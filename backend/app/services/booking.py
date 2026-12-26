from datetime import timedelta

from fastapi import HTTPException
from sqlalchemy import func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..core.db import utcnow
from ..core.security import new_reference
from ..models import ACTIVE_BOOKING, Booking, Slot, Student, User
from .email import send_email, when
from .site_settings import get_setting

AUDIENCE_LABEL = {"brothers": "brothers", "sisters": "sisters"}


def _check_fit(student: Student, slot: Slot) -> None:
    if student.audience != slot.audience:
        raise HTTPException(409, f"This class is for {AUDIENCE_LABEL[slot.audience]}. Please choose another time.")
    if student.age_group != slot.course.age_group:
        raise HTTPException(409, f"This class is for the {slot.course.age_group} group. Please choose another class.")


def _busy(db: Session, student: Student, slot: Slot) -> Booking | None:
    return db.scalar(
        select(Booking)
        .join(Slot)
        .where(
            Booking.student_id == student.id,
            Booking.status == "confirmed",
            Slot.starts_at < slot.ends_at,
            Slot.ends_at > slot.starts_at,
        )
    )


def _free_used(db: Session, student: Student) -> bool:
    return bool(
        db.scalar(
            select(func.count(Booking.id)).where(
                Booking.student_id == student.id, Booking.payment == "free", Booking.status.in_(ACTIVE_BOOKING)
            )
        )
    )


def book(
    db: Session,
    user: User,
    student: Student,
    slot: Slot,
    attend_mode: str,
    note: str = "",
    whole_series: bool = False,
    by_admin: bool = False,
) -> tuple[list[Booking], int]:
    """Books one class, or this and every later class in the series.

    Returns the bookings made and how many series dates had to be left out. The place is
    claimed with a single conditional UPDATE, so two families can never take the last one.
    """
    notice = 0 if by_admin else get_setting(db, "booking")["notice_hours"]
    earliest = utcnow() + timedelta(hours=notice)
    if slot.status != "open" or slot.starts_at < earliest:
        raise HTTPException(409, "This class can no longer be booked. Please choose another time.")
    if slot.private and not by_admin:
        raise HTTPException(404, "Class not found.")
    if not slot.course.published and not by_admin:
        raise HTTPException(409, "This class is not open for booking.")
    if slot.mode != "both" and slot.mode != attend_mode:
        raise HTTPException(409, "This class is not offered that way. Please choose online or in person again.")
    _check_fit(student, slot)

    slots = [slot]
    if whole_series and slot.series_id:
        slots += db.scalars(
            select(Slot)
            .where(
                Slot.series_id == slot.series_id,
                Slot.starts_at > slot.starts_at,
                Slot.status == "open",
                Slot.private.is_(False),
            )
            .order_by(Slot.starts_at)
        ).all()

    # Serialise this student's bookings so the free first class can only be given once.
    db.execute(update(Student).where(Student.id == student.id).values(archived=Student.archived))

    made, skipped = [], 0
    free_used = _free_used(db, student)
    for index, item in enumerate(slots):
        conflict = _busy(db, student, item)
        if conflict:
            if index == 0:
                db.rollback()
                same = conflict.slot_id == item.id
                raise HTTPException(
                    409,
                    f"{student.first_name} is already booked into this class."
                    if same
                    else f"{student.first_name} already has a class at that time.",
                )
            skipped += 1
            continue
        claimed = db.execute(
            update(Slot)
            .where(Slot.id == item.id, Slot.status == "open", Slot.booked_count < Slot.capacity)
            .values(booked_count=Slot.booked_count + 1)
            .execution_options(synchronize_session=False)
        )
        if claimed.rowcount != 1:
            if index == 0:
                db.rollback()
                raise HTTPException(409, "Someone has just taken the last place. Please choose another time.")
            skipped += 1
            continue
        booking = Booking(
            reference=new_reference("RQ"),
            user_id=user.id,
            student_id=student.id,
            slot_id=item.id,
            attend_mode=attend_mode,
            note=note,
            payment="due" if free_used else "free",
        )
        free_used = True
        db.add(booking)
        made.append(booking)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "That booking could not be saved. Please try again.") from None
    for booking in made:
        db.refresh(booking)
        db.refresh(booking.slot)
    return made, skipped


def release(db: Session, booking: Booking, by: str) -> bool:
    """Cancels a booking and frees the place. False if it was already cancelled."""
    changed = db.execute(
        update(Booking)
        .where(Booking.id == booking.id, Booking.status == "confirmed")
        .values(status="cancelled", cancelled_by=by)
        .execution_options(synchronize_session=False)
    )
    if changed.rowcount != 1:
        db.rollback()
        return False
    db.execute(
        update(Slot)
        .where(Slot.id == booking.slot_id, Slot.booked_count > 0)
        .values(booked_count=Slot.booked_count - 1)
        .execution_options(synchronize_session=False)
    )
    db.commit()
    db.refresh(booking)
    db.refresh(booking.slot)
    return True


def can_cancel(booking: Booking, cancel_hours: int) -> bool:
    return booking.status == "confirmed" and booking.slot.starts_at > utcnow() + timedelta(hours=cancel_hours)


def place_text(booking: Booking) -> str:
    slot = booking.slot
    if booking.attend_mode == "online":
        return f"Online: {slot.meeting_link}" if slot.meeting_link else "Online. Your class link will appear in your account before the class."
    return f"In person: {slot.location}" if slot.location else "In person. We will confirm the address with you before the class."


def confirmation_email(user: User, bookings: list[Booking]) -> None:
    first = bookings[0]
    dates = "\n".join(f"{when(b.slot.starts_at)} ({b.reference})" for b in bookings)
    free = any(b.payment == "free" for b in bookings)
    due = any(b.payment == "due" for b in bookings)
    send_email(
        user.email,
        f"Booked: {first.slot.course.title} for {first.student.first_name}",
        [
            f"Assalamu alaikum {user.name},",
            f"{first.student.full_name} is booked into {first.slot.course.title} with {first.slot.teacher.name}.",
            dates,
            place_text(first),
            f"The first class, on {when(first.slot.starts_at)}, is free." if free else "",
            "Fees for later classes are arranged directly with the teacher. No payment is taken on the website." if due else "",
            "If you need to change anything, you can do it from your account.",
        ],
        ("View my bookings", "/account/bookings"),
    )

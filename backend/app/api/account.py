from datetime import datetime

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from sqlalchemy import func, select, update
from sqlalchemy.orm import joinedload

from ..core.db import utcnow
from ..core.deps import DB, CurrentUser, RateLimit
from ..core.security import new_reference
from ..models import Booking, ClassRequest, Course, Slot, Student, Teacher
from ..schemas import BookingIn, BookingOut, RequestIn, RequestOut, StudentIn, StudentOut
from ..services.booking import book, can_cancel, confirmation_email, release
from ..services.email import notify_admin, send_email, when
from ..services.site_settings import get_setting

router = APIRouter(prefix="/account", tags=["account"])


def own_student(db: DB, user: CurrentUser, student_id: int) -> Student:
    student = db.get(Student, student_id)
    if not student or student.user_id != user.id or student.archived:
        raise HTTPException(404, "Student not found.")
    return student


def to_out(booking: Booking, cancel_hours: int) -> BookingOut:
    out = BookingOut.model_validate(booking)
    out.can_cancel = can_cancel(booking, cancel_hours)
    if booking.status == "confirmed" and booking.attend_mode == "online":
        out.meeting_link = booking.slot.meeting_link
    return out


@router.get("/students", response_model=list[StudentOut])
def students(db: DB, user: CurrentUser):
    return db.scalars(select(Student).where(Student.user_id == user.id, Student.archived.is_(False)).order_by(Student.id)).all()


@router.post("/students", response_model=StudentOut, status_code=201)
def add_student(data: StudentIn, db: DB, user: CurrentUser):
    count = db.scalar(select(func.count(Student.id)).where(Student.user_id == user.id, Student.archived.is_(False)))
    if count >= 12:
        raise HTTPException(409, "An account can hold up to 12 students. Please contact us if you need more.")
    student = Student(user_id=user.id, **data.model_dump())
    db.add(student)
    db.commit()
    return student


@router.put("/students/{student_id}", response_model=StudentOut)
def edit_student(student_id: int, data: StudentIn, db: DB, user: CurrentUser):
    student = own_student(db, user, student_id)
    if (student.age_group, student.audience) != (data.age_group, data.audience) and _has_upcoming(db, student):
        raise HTTPException(409, "Cancel this student's upcoming classes before changing their group.")
    for key, value in data.model_dump().items():
        setattr(student, key, value)
    db.commit()
    return student


def _has_upcoming(db: DB, student: Student) -> bool:
    return bool(
        db.scalar(
            select(func.count(Booking.id))
            .join(Slot)
            .where(Booking.student_id == student.id, Booking.status == "confirmed", Slot.ends_at > utcnow())
        )
    )


@router.delete("/students/{student_id}", status_code=204)
def remove_student(student_id: int, db: DB, user: CurrentUser):
    student = own_student(db, user, student_id)
    if _has_upcoming(db, student):
        raise HTTPException(409, "Cancel this student's upcoming classes first.")
    db.execute(
        update(ClassRequest)
        .where(ClassRequest.student_id == student.id, ClassRequest.status.in_(["new", "offered"]))
        .values(status="withdrawn")
    )
    student.archived = True
    db.commit()


@router.get("/bookings", response_model=list[BookingOut])
def bookings(db: DB, user: CurrentUser):
    hours = get_setting(db, "booking")["cancel_hours"]
    rows = db.scalars(
        select(Booking)
        .join(Slot)
        .options(joinedload(Booking.student), joinedload(Booking.slot).joinedload(Slot.course), joinedload(Booking.slot).joinedload(Slot.teacher))
        .where(Booking.user_id == user.id)
        .order_by(Slot.starts_at)
    ).all()
    return [to_out(b, hours) for b in rows]


@router.post("/bookings", status_code=201, dependencies=[Depends(RateLimit("book", 60, 3600))])
def create_booking(data: BookingIn, db: DB, user: CurrentUser, tasks: BackgroundTasks):
    student = own_student(db, user, data.student_id)
    slot = db.get(Slot, data.slot_id)
    if not slot:
        raise HTTPException(404, "Class not found.")
    made, skipped = book(db, user, student, slot, data.attend_mode, data.note, data.whole_series)
    tasks.add_task(confirmation_email, user, made)
    tasks.add_task(
        notify_admin,
        f"New booking: {slot.course.title}",
        [
            f"{student.full_name}, booked by {user.name} ({user.email})",
            f"{when(slot.starts_at)}{f' and {len(made) - 1} later classes' if len(made) > 1 else ''}",
            data.note,
        ],
        "/admin/bookings",
    )
    hours = get_setting(db, "booking")["cancel_hours"]
    return {"bookings": [to_out(b, hours) for b in made], "skipped": skipped}


@router.post("/bookings/{booking_id}/cancel", response_model=BookingOut)
def cancel_booking(booking_id: int, db: DB, user: CurrentUser, tasks: BackgroundTasks):
    booking = db.get(Booking, booking_id)
    if not booking or booking.user_id != user.id:
        raise HTTPException(404, "Booking not found.")
    hours = get_setting(db, "booking")["cancel_hours"]
    if booking.status != "confirmed":
        raise HTTPException(409, "This booking has already been changed.")
    if not can_cancel(booking, hours):
        raise HTTPException(409, f"Classes can be cancelled online up to {hours} hours before. Please contact us instead.")
    if not release(db, booking, "family"):
        raise HTTPException(409, "This booking has already been changed.")
    summary = f"{booking.slot.course.title}, {when(booking.slot.starts_at)} ({booking.reference})"
    tasks.add_task(send_email, user.email, "Your class is cancelled", [f"Assalamu alaikum {user.name},", f"We have cancelled {booking.student.first_name}'s class.", summary], ("Choose another time", "/timetable"))
    tasks.add_task(notify_admin, "Booking cancelled", [f"{booking.student.full_name}, cancelled by {user.name}", summary], "/admin/bookings")
    return to_out(booking, hours)


@router.get("/requests", response_model=list[RequestOut])
def requests(db: DB, user: CurrentUser):
    return db.scalars(select(ClassRequest).where(ClassRequest.user_id == user.id).order_by(ClassRequest.id.desc())).all()


@router.post("/requests", response_model=RequestOut, status_code=201, dependencies=[Depends(RateLimit("request", 15, 3600))])
def create_request(data: RequestIn, db: DB, user: CurrentUser, tasks: BackgroundTasks):
    student = own_student(db, user, data.student_id)
    item = ClassRequest(reference=new_reference("RR"), user_id=user.id, **data.model_dump())
    db.add(item)
    db.commit()
    tasks.add_task(
        notify_admin,
        f"New class request from {user.name}",
        [
            f"{student.full_name} ({student.age_group}, {student.audience}) would like {data.format} classes: {data.subject}",
            f"Days: {', '.join(data.preferred_days)}. Times: {', '.join(data.preferred_times)}.",
            data.message,
        ],
        "/admin/requests",
    )
    return item


def _own_request(db: DB, user: CurrentUser, request_id: int) -> ClassRequest:
    item = db.get(ClassRequest, request_id)
    if not item or item.user_id != user.id:
        raise HTTPException(404, "Request not found.")
    return item


@router.post("/requests/{request_id}/withdraw", response_model=RequestOut)
def withdraw(request_id: int, db: DB, user: CurrentUser):
    item = _own_request(db, user, request_id)
    if item.status not in ("new", "offered"):
        raise HTTPException(409, "This request has already been answered.")
    item.status = "withdrawn"
    db.commit()
    return item


@router.post("/requests/{request_id}/accept", response_model=RequestOut)
def accept(request_id: int, db: DB, user: CurrentUser, tasks: BackgroundTasks):
    item = _own_request(db, user, request_id)
    if item.status != "offered" or not item.offer:
        raise HTTPException(409, "There is no open offer on this request.")
    offer = item.offer
    starts_at, ends_at = datetime.fromisoformat(offer["starts_at"]), datetime.fromisoformat(offer["ends_at"])
    if starts_at < utcnow():
        raise HTTPException(409, "This offer has passed. Please send a new request.")
    if not db.get(Course, offer["course_id"]) or not db.get(Teacher, offer["teacher_id"]):
        raise HTTPException(409, "This offer is no longer available. Please contact us.")
    claimed = db.execute(
        update(ClassRequest)
        .where(ClassRequest.id == item.id, ClassRequest.status == "offered")
        .values(status="accepted")
        .execution_options(synchronize_session=False)
    )
    if claimed.rowcount != 1:
        db.rollback()
        raise HTTPException(409, "This request has already been answered.")
    if teacher_busy(db, offer["teacher_id"], starts_at, ends_at):
        db.rollback()
        raise HTTPException(409, "That time has just been taken. Please contact us and we will offer another.")
    slot = Slot(
        course_id=offer["course_id"],
        teacher_id=offer["teacher_id"],
        starts_at=starts_at,
        ends_at=ends_at,
        format=item.format,
        mode=item.mode,
        audience=item.student.audience,
        capacity=1,
        meeting_link=offer.get("meeting_link", ""),
        location=offer.get("location", ""),
        private=True,
    )
    db.add(slot)
    db.flush()
    made, _ = book(db, user, item.student, slot, item.mode, by_admin=True)
    tasks.add_task(confirmation_email, user, made)
    tasks.add_task(notify_admin, f"Offer accepted by {user.name}", [f"{item.student.full_name}: {offer['course_title']}, {when(starts_at)}"], "/admin/bookings")
    db.refresh(item)
    return item


def teacher_busy(db: DB, teacher_id: int, starts_at: datetime, ends_at: datetime, ignore: int | None = None) -> Slot | None:
    query = select(Slot).where(
        Slot.teacher_id == teacher_id, Slot.status == "open", Slot.starts_at < ends_at, Slot.ends_at > starts_at
    )
    return db.scalar(query.where(Slot.id != ignore) if ignore else query)

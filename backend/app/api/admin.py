import re
import unicodedata
import uuid
from datetime import date, datetime, timedelta, timezone

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, UploadFile
from sqlalchemy import func, select, update
from sqlalchemy.orm import joinedload

from ..core.config import settings
from ..core.db import utcnow
from ..core.deps import DB, admin_user
from ..models import Booking, ClassRequest, ContactMessage, Course, Post, Slot, Student, Teacher, Video
from ..schemas import (
    AdminBookingIn,
    AdminBookingOut,
    AdminBookingPatch,
    AdminRequestOut,
    AdminSlotOut,
    AdminStudentOut,
    BookingSettings,
    ContactSettings,
    CourseIn,
    CourseOut,
    DeclineIn,
    MessageOut,
    MessageStatusIn,
    OfferIn,
    PostIn,
    PostOut,
    PrayerSettings,
    ReplyIn,
    SeriesIn,
    SlotIn,
    SlotPatch,
    TeacherIn,
    TeacherOut,
    VideoIn,
    VideoOut,
)
from ..services import media, prayer
from ..services.booking import book, confirmation_email, release
from ..services.email import send_email, when
from ..services.site_settings import get_setting, save_setting
from .account import teacher_busy

router = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(admin_user)])


def find(db: DB, model, item_id: int, name: str):
    item = db.get(model, item_id)
    if not item:
        raise HTTPException(404, f"{name} not found.")
    return item


def make_slug(db: DB, model, title: str) -> str:
    plain = unicodedata.normalize("NFKD", title).encode("ascii", "ignore").decode().lower().replace("'", "")
    base = re.sub(r"[^a-z0-9]+", "-", plain).strip("-")[:100] or "item"
    slug, number = base, 2
    while db.scalar(select(model.id).where(model.slug == slug)):
        slug, number = f"{base}-{number}", number + 1
    return slug


# Overview
@router.get("/overview")
def overview(db: DB):
    now = utcnow()
    today = datetime.now(prayer.LONDON).date()
    day_start = datetime.combine(today, datetime.min.time(), prayer.LONDON)
    count = lambda query: db.scalar(query) or 0  # noqa: E731
    upcoming = db.scalars(
        select(Slot)
        .options(joinedload(Slot.course), joinedload(Slot.teacher))
        .where(Slot.status == "open", Slot.booked_count > 0, Slot.ends_at > now)
        .order_by(Slot.starts_at)
        .limit(8)
    ).all()
    checked = date.fromisoformat(get_setting(db, "prayer")["jamaat_checked_on"])
    return {
        "today": count(select(func.count(Slot.id)).where(Slot.status == "open", Slot.booked_count > 0, Slot.starts_at >= day_start, Slot.starts_at < day_start + timedelta(days=1))),
        "week": count(select(func.count(Booking.id)).join(Slot).where(Booking.status == "confirmed", Slot.starts_at >= now, Slot.starts_at < now + timedelta(days=7))),
        "requests": count(select(func.count(ClassRequest.id)).where(ClassRequest.status == "new")),
        "messages": count(select(func.count(ContactMessage.id)).where(ContactMessage.status == "new")),
        "fees_due": count(select(func.count(Booking.id)).join(Slot).where(Booking.payment == "due", Booking.status.in_(["confirmed", "attended"]), Slot.starts_at < now)),
        "missing_links": count(select(func.count(Slot.id)).where(Slot.status == "open", Slot.booked_count > 0, Slot.starts_at > now, Slot.mode != "in_person", Slot.meeting_link == "")),
        "open_places": count(select(func.sum(Slot.capacity - Slot.booked_count)).where(Slot.status == "open", Slot.private.is_(False), Slot.starts_at > now)),
        "jamaat_out_of_date": (today - checked).days > prayer.JAMAAT_VALID_DAYS,
        "email_ready": bool(settings.resend_api_key),
        "upcoming": [AdminSlotOut.model_validate(s) for s in upcoming],
    }


# Timetable
def _utc(day: date, clock) -> datetime:
    return datetime.combine(day, clock.replace(tzinfo=None), prayer.LONDON).astimezone(timezone.utc)


def _slot_values(data: SlotIn) -> dict:
    keep = {"course_id", "teacher_id", "format", "mode", "audience", "capacity", "meeting_link", "location"}
    return data.model_dump(include=keep)


def _check_refs(db: DB, data: SlotIn) -> None:
    course = find(db, Course, data.course_id, "Class")
    find(db, Teacher, data.teacher_id, "Teacher")
    if data.format not in course.formats:
        raise HTTPException(409, f"{course.title} is not set up for {data.format} classes. Edit the class first.")


@router.get("/slots", response_model=list[AdminSlotOut])
def list_slots(db: DB, start: date, days: int = Query(7, ge=1, le=62)):
    begin = datetime.combine(start, datetime.min.time(), prayer.LONDON)
    finish = datetime.combine(start + timedelta(days=days), datetime.min.time(), prayer.LONDON)
    rows = db.scalars(
        select(Slot)
        .options(joinedload(Slot.course), joinedload(Slot.teacher))
        .where(Slot.starts_at >= begin, Slot.starts_at < finish, Slot.status == "open")
        .order_by(Slot.starts_at)
    ).all()
    times, booking = get_setting(db, "prayer"), get_setting(db, "booking")
    result = []
    for row in rows:
        out = AdminSlotOut.model_validate(row)
        out.clash = prayer.clash(row.starts_at, row.ends_at, times, booking)
        result.append(out)
    return result


@router.get("/slots/{slot_id}/bookings", response_model=list[AdminBookingOut])
def slot_bookings(slot_id: int, db: DB):
    return db.scalars(select(Booking).where(Booking.slot_id == slot_id, Booking.status != "cancelled").order_by(Booking.id)).all()


@router.post("/slots", response_model=AdminSlotOut, status_code=201)
def create_slot(data: SlotIn, db: DB):
    _check_refs(db, data)
    starts_at = _utc(data.start_date, data.start_time)
    ends_at = starts_at + timedelta(minutes=data.duration_minutes)
    if starts_at <= utcnow():
        raise HTTPException(409, "Choose a time in the future.")
    if teacher_busy(db, data.teacher_id, starts_at, ends_at):
        raise HTTPException(409, "This teacher already has a class at that time.")
    slot = Slot(starts_at=starts_at, ends_at=ends_at, **_slot_values(data))
    db.add(slot)
    db.commit()
    out = AdminSlotOut.model_validate(slot)
    out.clash = prayer.clash(starts_at, ends_at, get_setting(db, "prayer"), get_setting(db, "booking"))
    return out


def _plan(db: DB, data: SeriesIn) -> list[dict]:
    times, booking = get_setting(db, "prayer"), get_setting(db, "booking")
    day, plan = data.start_date, []
    while day <= data.end_date:
        if day.weekday() in data.weekdays:
            starts_at = _utc(day, data.start_time)
            ends_at = starts_at + timedelta(minutes=data.duration_minutes)
            name = prayer.clash(starts_at, ends_at, times, booking)
            if starts_at <= utcnow():
                reason, skip = "In the past", True
            elif teacher_busy(db, data.teacher_id, starts_at, ends_at):
                reason, skip = "Teacher already busy", True
            else:
                reason, skip = (f"Overlaps {name}" if name else ""), bool(name) and data.skip_prayer_clashes
            plan.append({"starts_at": starts_at, "ends_at": ends_at, "reason": reason, "skip": skip})
        day += timedelta(days=1)
    return plan


@router.post("/slots/series/preview")
def preview_series(data: SeriesIn, db: DB):
    _check_refs(db, data)
    return _plan(db, data)


@router.post("/slots/series", status_code=201)
def create_series(data: SeriesIn, db: DB):
    _check_refs(db, data)
    plan = _plan(db, data)
    chosen = [p for p in plan if not p["skip"]]
    if not chosen:
        raise HTTPException(409, "No dates are free with these settings. Try another time or teacher.")
    series_id = str(uuid.uuid4())
    db.add_all(Slot(starts_at=p["starts_at"], ends_at=p["ends_at"], series_id=series_id, **_slot_values(data)) for p in chosen)
    db.commit()
    return {"created": len(chosen), "skipped": len(plan) - len(chosen)}


@router.patch("/slots/{slot_id}", response_model=AdminSlotOut)
def edit_slot(slot_id: int, data: SlotPatch, db: DB):
    slot = find(db, Slot, slot_id, "Class")
    targets = [slot]
    if data.whole_series and slot.series_id:
        targets = db.scalars(select(Slot).where(Slot.series_id == slot.series_id, Slot.starts_at >= slot.starts_at, Slot.status == "open")).all()
    for item in targets:
        if data.capacity is not None and item.format == "group":
            if data.capacity < item.booked_count:
                db.rollback()
                raise HTTPException(409, "There are already more students booked than that.")
            item.capacity = data.capacity
        if data.teacher_id is not None and data.teacher_id != item.teacher_id:
            find(db, Teacher, data.teacher_id, "Teacher")
            if teacher_busy(db, data.teacher_id, item.starts_at, item.ends_at, item.id):
                db.rollback()
                raise HTTPException(409, "That teacher already has a class at one of these times.")
            item.teacher_id = data.teacher_id
        if data.meeting_link is not None:
            item.meeting_link = data.meeting_link
        if data.location is not None:
            item.location = data.location
    db.commit()
    db.refresh(slot)
    return slot


@router.delete("/slots/{slot_id}")
def cancel_slot(slot_id: int, db: DB, tasks: BackgroundTasks, whole_series: bool = False, reason: str = Query("", max_length=500)):
    slot = find(db, Slot, slot_id, "Class")
    targets = [slot]
    if whole_series and slot.series_id:
        targets = db.scalars(select(Slot).where(Slot.series_id == slot.series_id, Slot.starts_at >= slot.starts_at, Slot.status == "open")).all()
    ids = [s.id for s in targets if s.ends_at > utcnow()]
    if not ids:
        raise HTTPException(409, "This class has already taken place.")
    db.execute(update(Slot).where(Slot.id.in_(ids)).values(status="cancelled"))
    db.commit()
    families: dict[tuple[int, int], list[Booking]] = {}
    for booking in db.scalars(select(Booking).where(Booking.slot_id.in_(ids), Booking.status == "confirmed")).all():
        if release(db, booking, "admin"):
            families.setdefault((booking.user_id, booking.student_id), []).append(booking)
    for items in families.values():
        first = items[0]
        tasks.add_task(
            send_email,
            first.user.email,
            f"Class cancelled: {first.slot.course.title}",
            [
                f"Assalamu alaikum {first.user.name},",
                f"We are sorry, {first.student.first_name}'s class will not take place:",
                "\n".join(when(b.slot.starts_at) for b in items),
                reason,
                "Please choose another time that suits you. If this was a free first class, the next one you book is free instead.",
            ],
            ("Choose another time", "/timetable"),
        )
    return {"cancelled": len(ids), "families": len(families)}


# Bookings
@router.get("/bookings", response_model=list[AdminBookingOut])
def list_bookings(
    db: DB,
    view: str = Query("upcoming", pattern="^(upcoming|past|cancelled|fees)$"),
    search: str = Query("", max_length=80),
    student_id: int | None = None,
):
    query = (
        select(Booking)
        .join(Slot)
        .join(Student, Booking.student_id == Student.id)
        .options(joinedload(Booking.user), joinedload(Booking.student), joinedload(Booking.slot).joinedload(Slot.course), joinedload(Booking.slot).joinedload(Slot.teacher))
        .limit(300)
    )
    now = utcnow()
    if student_id:
        query = query.where(Booking.student_id == student_id).order_by(Slot.starts_at.desc())
    elif view == "upcoming":
        query = query.where(Booking.status == "confirmed", Slot.ends_at > now).order_by(Slot.starts_at)
    elif view == "past":
        query = query.where(Booking.status != "cancelled", Slot.ends_at <= now).order_by(Slot.starts_at.desc())
    elif view == "cancelled":
        query = query.where(Booking.status == "cancelled").order_by(Booking.id.desc())
    else:
        query = query.where(Booking.payment == "due", Booking.status.in_(["confirmed", "attended"])).order_by(Slot.starts_at)
    if search.strip():
        term = search.strip().lower()
        name = func.lower(Student.first_name + " " + Student.last_name)
        query = query.where(name.contains(term, autoescape=True) | func.lower(Booking.reference).contains(term, autoescape=True))
    return db.scalars(query).all()


@router.post("/bookings", response_model=list[AdminBookingOut], status_code=201)
def add_booking(data: AdminBookingIn, db: DB, tasks: BackgroundTasks):
    student = find(db, Student, data.student_id, "Student")
    slot = find(db, Slot, data.slot_id, "Class")
    made, _ = book(db, student.user, student, slot, data.attend_mode, data.note, data.whole_series, by_admin=True)
    tasks.add_task(confirmation_email, student.user, made)
    return made


@router.patch("/bookings/{booking_id}", response_model=AdminBookingOut)
def edit_booking(booking_id: int, data: AdminBookingPatch, db: DB, tasks: BackgroundTasks):
    booking = find(db, Booking, booking_id, "Booking")
    if data.status and data.status != booking.status:
        if booking.status == "cancelled":
            raise HTTPException(409, "A cancelled booking cannot be reopened. Please make a new one.")
        if data.status == "cancelled":
            if not release(db, booking, "admin"):
                raise HTTPException(409, "Mark this class as booked again before cancelling it.")
            tasks.add_task(
                send_email,
                booking.user.email,
                "Your class is cancelled",
                [f"Assalamu alaikum {booking.user.name},", f"We have cancelled {booking.student.first_name}'s class:", f"{booking.slot.course.title}, {when(booking.slot.starts_at)}"],
                ("Choose another time", "/timetable"),
            )
        else:
            if data.status != "confirmed" and booking.slot.starts_at > utcnow():
                raise HTTPException(409, "Attendance can be marked once the class has started.")
            booking.status = data.status
    if data.payment:
        booking.payment = data.payment
    if data.admin_note is not None:
        booking.admin_note = data.admin_note
    db.commit()
    db.refresh(booking)
    return booking


# Requests
@router.get("/requests", response_model=list[AdminRequestOut])
def list_requests(db: DB):
    return db.scalars(select(ClassRequest).options(joinedload(ClassRequest.user), joinedload(ClassRequest.student)).order_by(ClassRequest.id.desc()).limit(300)).all()


@router.post("/requests/{request_id}/offer", response_model=AdminRequestOut)
def offer_time(request_id: int, data: OfferIn, db: DB, tasks: BackgroundTasks):
    item = find(db, ClassRequest, request_id, "Request")
    if item.status not in ("new", "offered"):
        raise HTTPException(409, "This request has already been closed.")
    course = find(db, Course, data.course_id, "Class")
    teacher = find(db, Teacher, data.teacher_id, "Teacher")
    if course.age_group != item.student.age_group:
        raise HTTPException(409, f"Choose a class from the {item.student.age_group} group for this student.")
    starts_at = _utc(data.start_date, data.start_time)
    ends_at = starts_at + timedelta(minutes=data.duration_minutes)
    if starts_at <= utcnow():
        raise HTTPException(409, "Choose a time in the future.")
    if teacher_busy(db, teacher.id, starts_at, ends_at):
        raise HTTPException(409, "This teacher already has a class at that time.")
    item.offer = {
        "course_id": course.id,
        "course_title": course.title,
        "teacher_id": teacher.id,
        "teacher_name": teacher.name,
        "starts_at": starts_at.isoformat(),
        "ends_at": ends_at.isoformat(),
        "meeting_link": data.meeting_link,
        "location": data.location,
    }
    item.reply, item.status = data.reply, "offered"
    db.commit()
    tasks.add_task(
        send_email,
        item.user.email,
        f"A class time for {item.student.first_name}",
        [f"Assalamu alaikum {item.user.name},", f"We can offer {course.title} with {teacher.name} on {when(starts_at)}.", data.reply, "Please accept it from your account to confirm the place."],
        ("See the offer", "/account/requests"),
    )
    return item


@router.post("/requests/{request_id}/decline", response_model=AdminRequestOut)
def decline_request(request_id: int, data: DeclineIn, db: DB, tasks: BackgroundTasks):
    item = find(db, ClassRequest, request_id, "Request")
    if item.status not in ("new", "offered"):
        raise HTTPException(409, "This request has already been closed.")
    item.reply, item.status = data.reply, "declined"
    db.commit()
    tasks.add_task(send_email, item.user.email, "About your class request", [f"Assalamu alaikum {item.user.name},", data.reply], ("See open classes", "/timetable"))
    return item


# Students
@router.get("/students", response_model=list[AdminStudentOut])
def list_students(db: DB, search: str = Query("", max_length=80)):
    counts = dict(db.execute(select(Booking.student_id, func.count(Booking.id)).where(Booking.status != "cancelled").group_by(Booking.student_id)).all())
    query = select(Student).options(joinedload(Student.user)).where(Student.archived.is_(False)).order_by(Student.first_name).limit(500)
    if search.strip():
        query = query.where(func.lower(Student.first_name + " " + Student.last_name).contains(search.strip().lower(), autoescape=True))
    result = []
    for student in db.scalars(query):
        out = AdminStudentOut.model_validate(student)
        out.bookings = counts.get(student.id, 0)
        result.append(out)
    return result


# Classes and teachers
@router.get("/courses", response_model=list[CourseOut])
def list_courses(db: DB):
    return db.scalars(select(Course).order_by(Course.sort, Course.id)).all()


@router.post("/courses", response_model=CourseOut, status_code=201)
def create_course(data: CourseIn, db: DB):
    item = Course(slug=make_slug(db, Course, data.title), **data.model_dump())
    db.add(item)
    db.commit()
    return item


@router.put("/courses/{course_id}", response_model=CourseOut)
def edit_course(course_id: int, data: CourseIn, db: DB):
    item = find(db, Course, course_id, "Class")
    if data.age_group != item.age_group and db.scalar(select(Slot.id).where(Slot.course_id == item.id, Slot.status == "open", Slot.ends_at > utcnow())):
        raise HTTPException(409, "This class has upcoming times, so its age group cannot change. Create a new class instead.")
    for key, value in data.model_dump().items():
        setattr(item, key, value)
    db.commit()
    return item


@router.delete("/courses/{course_id}", status_code=204)
def delete_course(course_id: int, db: DB):
    item = find(db, Course, course_id, "Class")
    if db.scalar(select(Slot.id).where(Slot.course_id == item.id)):
        raise HTTPException(409, "This class has times in the timetable. Hide it instead of deleting it.")
    db.delete(item)
    db.commit()


@router.get("/teachers", response_model=list[TeacherOut])
def list_teachers(db: DB):
    return db.scalars(select(Teacher).order_by(Teacher.is_lead.desc(), Teacher.sort, Teacher.id)).all()


def _one_lead(db: DB, item: Teacher) -> None:
    if item.is_lead:
        db.execute(update(Teacher).where(Teacher.id != item.id).values(is_lead=False))


@router.post("/teachers", response_model=TeacherOut, status_code=201)
def create_teacher(data: TeacherIn, db: DB):
    item = Teacher(**data.model_dump())
    db.add(item)
    db.flush()
    _one_lead(db, item)
    db.commit()
    return item


@router.put("/teachers/{teacher_id}", response_model=TeacherOut)
def edit_teacher(teacher_id: int, data: TeacherIn, db: DB):
    item = find(db, Teacher, teacher_id, "Teacher")
    for key, value in data.model_dump().items():
        setattr(item, key, value)
    _one_lead(db, item)
    db.commit()
    return item


@router.delete("/teachers/{teacher_id}", status_code=204)
def delete_teacher(teacher_id: int, db: DB):
    item = find(db, Teacher, teacher_id, "Teacher")
    if db.scalar(select(Slot.id).where(Slot.teacher_id == item.id)):
        raise HTTPException(409, "This teacher has classes in the timetable. Hide the profile instead.")
    db.delete(item)
    db.commit()


# Videos and articles
def _apply_published(item: Video | Post, data) -> None:
    for key, value in data.model_dump().items():
        setattr(item, key, value)
    if item.published and not item.published_at:
        item.published_at = utcnow()


def _remove_upload(url: str) -> None:
    if url.startswith("/uploads/") and re.fullmatch(r"[a-f0-9]{24}\.(mp4|webm|webp)", url[9:]):
        (settings.upload_path / url[9:]).unlink(missing_ok=True)


@router.get("/videos", response_model=list[VideoOut])
def list_videos(db: DB):
    return db.scalars(select(Video).order_by(Video.id.desc())).all()


@router.post("/videos", response_model=VideoOut, status_code=201)
def create_video(data: VideoIn, db: DB):
    item = Video(slug=make_slug(db, Video, data.title))
    _apply_published(item, data)
    db.add(item)
    db.commit()
    return item


@router.put("/videos/{video_id}", response_model=VideoOut)
def edit_video(video_id: int, data: VideoIn, db: DB):
    item = find(db, Video, video_id, "Video")
    _apply_published(item, data)
    db.commit()
    return item


@router.delete("/videos/{video_id}", status_code=204)
def delete_video(video_id: int, db: DB):
    item = find(db, Video, video_id, "Video")
    _remove_upload(item.source_url)
    db.delete(item)
    db.commit()


@router.get("/posts", response_model=list[PostOut])
def list_posts(db: DB):
    return db.scalars(select(Post).order_by(Post.id.desc())).all()


@router.post("/posts", response_model=PostOut, status_code=201)
def create_post(data: PostIn, db: DB):
    item = Post(slug=make_slug(db, Post, data.title))
    _apply_published(item, data)
    db.add(item)
    db.commit()
    return item


@router.put("/posts/{post_id}", response_model=PostOut)
def edit_post(post_id: int, data: PostIn, db: DB):
    item = find(db, Post, post_id, "Article")
    _apply_published(item, data)
    db.commit()
    return item


@router.delete("/posts/{post_id}", status_code=204)
def delete_post(post_id: int, db: DB):
    db.delete(find(db, Post, post_id, "Article"))
    db.commit()


@router.post("/uploads/image", status_code=201)
def upload_image(file: UploadFile):
    return {"url": media.save_image(file)}


@router.post("/uploads/video", status_code=201)
def upload_video(file: UploadFile):
    return {"url": media.save_video(file)}


# Messages
@router.get("/messages", response_model=list[MessageOut])
def list_messages(db: DB):
    return db.scalars(select(ContactMessage).order_by(ContactMessage.id.desc()).limit(300)).all()


@router.patch("/messages/{message_id}", response_model=MessageOut)
def set_message_status(message_id: int, data: MessageStatusIn, db: DB):
    item = find(db, ContactMessage, message_id, "Message")
    item.status = data.status
    db.commit()
    return item


@router.post("/messages/{message_id}/reply", response_model=MessageOut)
def reply_message(message_id: int, data: ReplyIn, db: DB):
    item = find(db, ContactMessage, message_id, "Message")
    contact = get_setting(db, "contact")
    sent = send_email(item.email, f"Re: {item.topic}", [f"Assalamu alaikum {item.name},", data.message], reply_to=contact["email"])
    if not sent:
        raise HTTPException(502, "The email could not be sent. Check the email settings, or reply from your own inbox.")
    item.replies = [*item.replies, {"message": data.message, "sent_at": utcnow().isoformat()}]
    item.status = "replied"
    db.commit()
    return item


@router.delete("/messages/{message_id}", status_code=204)
def delete_message(message_id: int, db: DB):
    db.delete(find(db, ContactMessage, message_id, "Message"))
    db.commit()


# Settings
@router.get("/settings")
def read_settings(db: DB):
    return {key: get_setting(db, key) for key in ("contact", "booking", "prayer")}


@router.put("/settings/contact")
def save_contact(data: ContactSettings, db: DB):
    return save_setting(db, "contact", data.model_dump(mode="json"))


@router.put("/settings/booking")
def save_booking(data: BookingSettings, db: DB):
    return save_setting(db, "booking", data.model_dump(mode="json"))


@router.put("/settings/prayer")
def save_prayer(data: PrayerSettings, db: DB):
    return save_setting(db, "prayer", data.model_dump(mode="json"))

from datetime import date, datetime, timedelta
from html import escape

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Response
from sqlalchemy import select
from sqlalchemy.orm import joinedload

from ..core.config import settings
from ..core.db import utcnow
from ..core.deps import DB, RateLimit
from ..models import ContactMessage, Course, Post, Slot, Teacher, Video
from ..schemas import (
    AgeGroup,
    Audience,
    ContactIn,
    CourseOut,
    Format,
    Mode,
    PostBrief,
    PostOut,
    SlotOut,
    Subject,
    TeacherOut,
    VideoOut,
)
from ..services import prayer
from ..services.email import notify_admin, send_email
from ..services.site_settings import get_setting

router = APIRouter(tags=["public"])


@router.get("/site")
def site(db: DB):
    booking = get_setting(db, "booking")
    return {
        "contact": get_setting(db, "contact"),
        "booking": {"notice_hours": booking["notice_hours"], "cancel_hours": booking["cancel_hours"]},
    }


@router.get("/teachers", response_model=list[TeacherOut])
def teachers(db: DB):
    return db.scalars(select(Teacher).where(Teacher.active).order_by(Teacher.is_lead.desc(), Teacher.sort, Teacher.id)).all()


@router.get("/courses", response_model=list[CourseOut])
def courses(db: DB, age_group: AgeGroup | None = None, subject: Subject | None = None):
    query = select(Course).where(Course.published).order_by(Course.sort, Course.id)
    if age_group:
        query = query.where(Course.age_group == age_group)
    if subject:
        query = query.where(Course.subject == subject)
    return db.scalars(query).all()


@router.get("/courses/{slug}", response_model=CourseOut)
def course(slug: str, db: DB):
    item = db.scalar(select(Course).where(Course.slug == slug, Course.published))
    if not item:
        raise HTTPException(404, "Class not found.")
    return item


@router.get("/slots", response_model=list[SlotOut])
def slots(
    db: DB,
    age_group: AgeGroup | None = None,
    audience: Audience | None = None,
    format: Format | None = None,
    mode: Mode | None = None,
    course: str | None = Query(None, max_length=120),
    days: int = Query(42, ge=1, le=190),
    limit: int = Query(200, ge=1, le=500),
):
    start = utcnow() + timedelta(hours=get_setting(db, "booking")["notice_hours"])
    query = (
        select(Slot)
        .join(Course)
        .options(joinedload(Slot.course), joinedload(Slot.teacher))
        .where(
            Slot.status == "open",
            Slot.private.is_(False),
            Course.published,
            Slot.starts_at >= start,
            Slot.starts_at < start + timedelta(days=days),
            Slot.booked_count < Slot.capacity,
        )
        .order_by(Slot.starts_at)
        .limit(limit)
    )
    if age_group:
        query = query.where(Course.age_group == age_group)
    if audience:
        query = query.where(Slot.audience == audience)
    if format:
        query = query.where(Slot.format == format)
    if mode:
        query = query.where(Slot.mode.in_([mode, "both"]))
    if course:
        query = query.where(Course.slug == course)
    return db.scalars(query).all()


@router.get("/slots/{slot_id}", response_model=SlotOut)
def slot(slot_id: int, db: DB):
    item = db.get(Slot, slot_id)
    if not item or item.private or item.status != "open" or not item.course.published:
        raise HTTPException(404, "This class time is no longer available.")
    return item


@router.get("/videos", response_model=list[VideoOut])
def videos(db: DB):
    return db.scalars(select(Video).where(Video.published).order_by(Video.published_at.desc(), Video.id.desc())).all()


@router.get("/videos/{slug}", response_model=VideoOut)
def video(slug: str, db: DB):
    item = db.scalar(select(Video).where(Video.slug == slug, Video.published))
    if not item:
        raise HTTPException(404, "Video not found.")
    return item


@router.get("/posts", response_model=list[PostBrief])
def posts(db: DB):
    return db.scalars(select(Post).where(Post.published).order_by(Post.published_at.desc(), Post.id.desc())).all()


@router.get("/posts/{slug}", response_model=PostOut)
def post(slug: str, db: DB):
    item = db.scalar(select(Post).where(Post.slug == slug, Post.published))
    if not item:
        raise HTTPException(404, "Article not found.")
    return item


@router.get("/prayer")
def prayer_month(db: DB, year: int = Query(ge=2020, le=2100), month: int = Query(ge=1, le=12)):
    config = get_setting(db, "prayer")
    public = {k: config[k] for k in ("mosque_name", "mosque_address", "mosque_url", "source_note", "asr", "hijri_offset", "jamaat_checked_on")}
    return {"mosque": public, "days": prayer.month_view(year, month, config)}


@router.get("/prayer/today")
def prayer_today(db: DB):
    config = get_setting(db, "prayer")
    today: date = datetime.now(prayer.LONDON).date()
    return {
        "mosque_name": config["mosque_name"],
        "hijri_offset": config["hijri_offset"],
        "today": prayer.day_view(today, config),
        "tomorrow": prayer.day_view(today + timedelta(days=1), config),
    }


@router.post("/contact", status_code=204, dependencies=[Depends(RateLimit("contact", 6, 3600))])
def contact(data: ContactIn, db: DB, tasks: BackgroundTasks):
    if data.website:
        return
    db.add(ContactMessage(name=data.name, email=data.email, phone=data.phone, topic=data.topic, message=data.message))
    db.commit()
    tasks.add_task(
        notify_admin,
        f"New message: {data.topic}",
        [f"From {data.name} ({data.email}{', ' + data.phone if data.phone else ''})", data.message],
        "/admin/messages",
        data.email,
    )
    tasks.add_task(
        send_email,
        data.email,
        "We have your message",
        [f"Assalamu alaikum {data.name},", "JazakAllahu khayran for getting in touch. We have your message and will reply by email."],
    )


@router.get("/sitemap.xml", include_in_schema=False)
def sitemap(db: DB):
    base = settings.site_url.rstrip("/")
    paths = ["/", "/about", "/classes", "/classes/primary", "/classes/secondary", "/classes/adults", "/timetable",
             "/prayer-times", "/videos", "/blog", "/questions", "/contact", "/safeguarding", "/privacy", "/terms"]
    paths += [f"/class/{s}" for s in db.scalars(select(Course.slug).where(Course.published))]
    paths += [f"/blog/{s}" for s in db.scalars(select(Post.slug).where(Post.published))]
    paths += [f"/videos/{s}" for s in db.scalars(select(Video.slug).where(Video.published))]
    urls = "".join(f"<url><loc>{escape(base + p)}</loc></url>" for p in paths)
    return Response(
        f'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{urls}</urlset>',
        media_type="application/xml",
    )

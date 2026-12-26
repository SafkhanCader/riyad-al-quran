"""Prepares the database: tables, administrator, teacher, programmes and articles.

    python -m app.setup              first run, safe to repeat
    python -m app.setup --demo       also adds sample class times and a sample family (local only)
    python -m app.setup --reset-admin-password
"""

import argparse
import secrets
import sys
import uuid
from datetime import datetime, time, timedelta, timezone

from alembic import command
from alembic.config import Config
from sqlalchemy import delete, func, select

from .api.admin import make_slug
from .core.config import BACKEND_DIR, settings
from .core.db import SessionLocal, utcnow
from .core.security import hash_password
from .models import AuthSession, Course, Post, Slot, Student, Teacher, User
from .seed_content import COURSES, POSTS, TEACHER_BIO
from .services import prayer
from .services.site_settings import get_setting

DEMO_EMAIL = "family@example.com"


def ensure_admin(db, reset: bool) -> None:
    email = settings.admin_email.lower()
    admin = db.scalar(select(User).where(User.role == "admin", User.email == email))
    if admin and not reset:
        print(f"Administrator already set up: {email}")
        return
    if settings.is_production and email.endswith("@example.com"):
        sys.exit("Set ADMIN_EMAIL to a real address before running setup in production.")
    password = settings.admin_password or secrets.token_urlsafe(12)
    if len(password) < 10:
        sys.exit("ADMIN_PASSWORD must be at least 10 characters.")
    if admin:
        admin.password_hash = hash_password(password)
        db.execute(delete(AuthSession).where(AuthSession.user_id == admin.id))
    else:
        if db.scalar(select(User.id).where(User.email == email)):
            sys.exit(f"{email} already belongs to a family account. Choose another ADMIN_EMAIL.")
        db.add(User(email=email, name=settings.admin_name, role="admin", password_hash=hash_password(password), terms_accepted_at=utcnow()))
    db.commit()
    shown = "(the one in your .env file)" if settings.admin_password else password
    print(f"\n  Admin email:    {email}\n  Admin password: {shown}\n  Save this now. It is not shown again.\n")


def ensure_content(db) -> None:
    if not db.scalar(select(func.count(Teacher.id))):
        db.add(Teacher(name="Badiudeen Abdul Samed", title="Founder and teacher", bio=TEACHER_BIO, is_lead=True))
    if not db.scalar(select(func.count(Course.id))):
        for index, item in enumerate(COURSES):
            db.add(Course(slug=make_slug(db, Course, item["title"]), sort=index, formats=["individual", "group"], **item))
            db.flush()
    if not db.scalar(select(func.count(Post.id))):
        for index, item in enumerate(POSTS):
            db.add(Post(slug=make_slug(db, Post, item["title"]), published_at=utcnow() - timedelta(days=index), **item))
            db.flush()
    db.commit()


def add_demo(db) -> None:
    if settings.is_production:
        sys.exit("Sample data is for local use only.")
    if not db.scalar(select(func.count(Slot.id))):
        teacher = db.scalar(select(Teacher).order_by(Teacher.is_lead.desc()))
        courses = {c.title: c for c in db.scalars(select(Course))}
        config, booking = get_setting(db, "prayer"), get_setting(db, "booking")
        both, link = "both", "https://meet.example.com/sample-class"
        # weekday (Monday is 0), start, class, format, mode, audience, places
        pattern = [
            (0, "18:30", "First Steps with Qaida", "individual", "online", "brothers", 1),
            (0, "19:10", "Tajweed for Young Readers", "group", "online", "sisters", 6),
            (0, "20:05", "Quran Reading for Adults", "group", "online", "brothers", 8),
            (1, "18:30", "Quran Reading for Children", "individual", "online", "sisters", 1),
            (1, "19:10", "Hifz Programme", "individual", "online", "brothers", 1),
            (1, "20:05", "Tajweed and Recitation", "individual", "online", "sisters", 1),
            (2, "18:30", "Little Muslims: Islamic Studies", "group", "online", "sisters", 8),
            (2, "19:25", "Islamic Studies for Teens", "group", "online", "brothers", 10),
            (3, "18:30", "First Steps with Qaida", "group", "online", "sisters", 6),
            (3, "19:10", "Arabic Foundations for Teens", "group", "online", "sisters", 8),
            (3, "20:05", "Quran Reading for Adults", "individual", "online", "sisters", 1),
            (5, "09:30", "Quran Reading for Children", "group", both, "brothers", 6),
            (5, "10:10", "Duas and Salah for Children", "group", both, "sisters", 8),
            (5, "10:50", "Tajweed for Young Readers", "group", "in_person", "brothers", 8),
            (6, "09:30", "Little Muslims: Islamic Studies", "group", both, "brothers", 8),
            (6, "10:25", "Islamic Studies for Adults", "group", both, "sisters", 12),
            (6, "19:00", "Hifz for Adults", "individual", "online", "brothers", 1),
        ]
        today = datetime.now(prayer.LONDON).date()
        for weekday, start, title, form, mode, audience, places in pattern:
            course, series = courses[title], str(uuid.uuid4())
            for offset in range(1, 43):
                day = today + timedelta(days=offset)
                if day.weekday() != weekday:
                    continue
                starts_at = datetime.combine(day, time.fromisoformat(start), prayer.LONDON).astimezone(timezone.utc)
                ends_at = starts_at + timedelta(minutes=course.duration_minutes)
                if prayer.clash(starts_at, ends_at, config, booking):
                    continue
                db.add(Slot(course_id=course.id, teacher_id=teacher.id, starts_at=starts_at, ends_at=ends_at, format=form,
                            mode=mode, audience=audience, capacity=places, series_id=series,
                            meeting_link="" if mode == "in_person" else link))
    if not db.scalar(select(User.id).where(User.email == DEMO_EMAIL)):
        password = secrets.token_urlsafe(10)
        family = User(email=DEMO_EMAIL, name="Sample Family", password_hash=hash_password(password), terms_accepted_at=utcnow())
        family.students = [
            Student(first_name="Yusuf", last_name="Sample", relation="child", age_group="primary", audience="brothers"),
            Student(first_name="Maryam", last_name="Sample", relation="child", age_group="secondary", audience="sisters", level="improver"),
        ]
        db.add(family)
        print(f"  Sample family:  {DEMO_EMAIL}\n  Password:       {password}\n")
    db.commit()


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--demo", action="store_true")
    parser.add_argument("--reset-admin-password", action="store_true")
    args = parser.parse_args()
    command.upgrade(Config(str(BACKEND_DIR / "alembic.ini")), "head")
    with SessionLocal() as db:
        ensure_admin(db, args.reset_admin_password)
        ensure_content(db)
        if args.demo:
            add_demo(db)
    print("Setup finished.")


if __name__ == "__main__":
    main()

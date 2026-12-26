"""Everything Badiudeen can change without a developer. Defaults live here, edits in the database."""

from copy import deepcopy

from sqlalchemy.orm import Session

from ..models import SiteSetting

DEFAULTS: dict[str, dict] = {
    "contact": {
        "email": "",
        "phone": "",
        "address": "",
        "area": "Finchley, London",
        "hours": "",
        "announcement": "",
    },
    "booking": {
        # How close to the start a family can still book, and still cancel online.
        "notice_hours": 2,
        "cancel_hours": 12,
        # Classes may not overlap this many minutes after a prayer begins.
        "prayer_gap_minutes": 15,
        "jumuah_from": "12:00",
        "jumuah_to": "14:30",
    },
    "prayer": {
        "mosque_name": "Finchley Mosque (IANL)",
        "mosque_address": "683-685 High Road, North Finchley, London N12 0DA",
        "mosque_url": "https://ianl.org.uk/monthly-prayer-times/",
        "source_note": "Finchley Mosque annual calendar, 2026",
        "asr": "mithl_1",
        "hijri_offset": 0,
        "adjust": {"fajr": 0, "sunrise": 0, "dhuhr": 0, "asr": 0, "maghrib": 0, "isha": 0},
        "jamaat": {"fajr": "06:45", "dhuhr": "13:00", "asr": "13:50", "maghrib": "+5", "isha": "20:00"},
        "jumuah": ["12:05", "12:45", "13:25"],
        "jamaat_checked_on": "2026-12-23",
    },
}


def get_setting(db: Session, key: str) -> dict:
    value = deepcopy(DEFAULTS[key])
    row = db.get(SiteSetting, key)
    if row:
        value.update(row.value)
    return value


def save_setting(db: Session, key: str, value: dict) -> dict:
    row = db.get(SiteSetting, key)
    if row:
        row.value = value
    else:
        db.add(SiteSetting(key=key, value=value))
    db.commit()
    return get_setting(db, key)

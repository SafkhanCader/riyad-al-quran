"""Prayer times for North Finchley.

The base table is Finchley Mosque's own annual calendar, held in GMT so that British
Summer Time is applied correctly in any year. The sun repeats its pattern each year to
within about a minute, and the admin can correct any prayer from the Prayer page.
"""

import csv
from datetime import date, datetime, time, timedelta, timezone
from functools import lru_cache
from pathlib import Path
from zoneinfo import ZoneInfo

LONDON = ZoneInfo("Europe/London")
PRAYERS = ("fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha")
OBLIGATORY = ("fajr", "dhuhr", "asr", "maghrib", "isha")
# Jamaat times change every few weeks, so old ones are hidden rather than shown wrong.
JAMAAT_VALID_DAYS = 31
_DATA = Path(__file__).resolve().parents[1] / "data" / "finchley_mosque_gmt.csv"


@lru_cache
def _table() -> dict[tuple[int, int], dict[str, str]]:
    with _DATA.open(encoding="utf-8") as handle:
        return {(int(r["month"]), int(r["day"])): r for r in csv.DictReader(handle)}


def times_for(day: date, config: dict) -> dict[str, datetime]:
    """London-local datetimes for every prayer on one day."""
    row = _table()[(2, 28) if (day.month, day.day) == (2, 29) else (day.month, day.day)]
    result = {}
    for name in PRAYERS:
        column = f"asr_{config['asr']}" if name == "asr" else name
        hour, minute = map(int, row[column].split(":"))
        moment = datetime.combine(day, time(hour, minute), timezone.utc)
        moment += timedelta(minutes=int(config["adjust"].get(name, 0)))
        result[name] = moment.astimezone(LONDON)
    return result


def _jamaat(begins: dict[str, datetime], config: dict, day: date) -> dict[str, str]:
    try:
        checked = date.fromisoformat(config["jamaat_checked_on"])
    except (ValueError, TypeError):
        return {}
    if not checked <= day <= checked + timedelta(days=JAMAAT_VALID_DAYS):
        return {}
    result = {}
    for name, value in config["jamaat"].items():
        if not value:
            continue
        if value.startswith("+"):
            result[name] = (begins[name] + timedelta(minutes=int(value[1:]))).strftime("%H:%M")
        elif value >= begins[name].strftime("%H:%M"):
            result[name] = value
    return result


def day_view(day: date, config: dict) -> dict:
    begins = times_for(day, config)
    jamaat = _jamaat(begins, config, day)
    friday = day.weekday() == 4
    if friday:
        jamaat.pop("dhuhr", None)
    return {
        "date": day.isoformat(),
        "begins": {k: v.strftime("%H:%M") for k, v in begins.items()},
        "starts_at": {k: v.astimezone(timezone.utc).isoformat() for k, v in begins.items()},
        "jamaat": jamaat,
        "jumuah": config["jumuah"] if friday and jamaat else [],
    }


def month_view(year: int, month: int, config: dict) -> list[dict]:
    day, days = date(year, month, 1), []
    while day.month == month:
        days.append(day_view(day, config))
        day += timedelta(days=1)
    return days


def clash(starts_at: datetime, ends_at: datetime, prayer: dict, booking: dict) -> str | None:
    """Name of the prayer a class would run into, or None."""
    start, end = starts_at.astimezone(LONDON), ends_at.astimezone(LONDON)
    gap = timedelta(minutes=int(booking["prayer_gap_minutes"]))
    if start.weekday() == 4:
        opens = datetime.combine(start.date(), time.fromisoformat(booking["jumuah_from"]), LONDON)
        closes = datetime.combine(start.date(), time.fromisoformat(booking["jumuah_to"]), LONDON)
        if start < closes and end > opens:
            return "Jumu'ah"
    begins = times_for(start.date(), prayer)
    for name in OBLIGATORY:
        if start < begins[name] + gap and end > begins[name]:
            return name.capitalize()
    return None

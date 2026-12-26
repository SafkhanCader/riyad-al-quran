from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta
from io import BytesIO

from fastapi.testclient import TestClient
from PIL import Image

from app.main import app
from app.services import prayer
from app.services.site_settings import DEFAULTS

from .conftest import add_student, client, make_family


def next_weekday(weekday: int, weeks: int = 1) -> date:
    today = datetime.now(prayer.LONDON).date()
    return today + timedelta(days=(weekday - today.weekday()) % 7 + 7 * weeks)


def course(admin, age="primary", title=None):
    return next(c for c in admin.get("/api/admin/courses").json() if c["age_group"] == age and (not title or c["title"] == title))


def slot_body(admin, age="primary", **over):
    # 23:00 to 23:30 never meets a prayer in winter or summer, so tests pass on any date.
    return {
        "course_id": course(admin, age)["id"], "teacher_id": admin.get("/api/admin/teachers").json()[0]["id"],
        "start_date": next_weekday(1).isoformat(), "start_time": "23:00", "duration_minutes": 30,
        "format": "group", "mode": "online", "audience": "brothers", "capacity": 2,
        "meeting_link": "https://meet.example.com/private", **over,
    }


def make_slot(admin, **over):
    r = admin.post("/api/admin/slots", json=slot_body(admin, **over))
    assert r.status_code == 201, r.text
    return r.json()


def do_book(c, slot, student, **over):
    return c.post("/api/account/bookings", json={"slot_id": slot["id"], "student_id": student["id"], "attend_mode": "online", **over})


def test_public_pages_have_content(visitor):
    assert len(visitor.get("/api/courses").json()) == 12
    assert len(visitor.get("/api/courses?age_group=adults").json()) == 4
    assert len(visitor.get("/api/posts").json()) == 3
    assert visitor.get("/api/teachers").json()[0]["name"] == "Badiudeen Abdul Samed"
    assert "/class/first-steps-with-qaida" in visitor.get("/api/sitemap.xml").text
    assert visitor.get("/api/site").json()["booking"]["cancel_hours"] == 12


def test_first_class_is_free_then_due(admin, family, fresh):
    student = add_student(family)
    one = make_slot(admin)
    two = make_slot(admin, start_date=next_weekday(2).isoformat())
    first = do_book(family, one, student)
    assert first.status_code == 201, first.text
    assert first.json()["bookings"][0]["payment"] == "free"
    assert first.json()["bookings"][0]["meeting_link"] == "https://meet.example.com/private"
    assert do_book(family, two, student).json()["bookings"][0]["payment"] == "due"
    subjects = [m["subject"] for m in fresh]
    assert any(s.startswith("Booked: ") for s in subjects)
    # Another child in the family has a free first class too.
    sibling = add_student(family, first_name="Hamza")
    assert do_book(family, one, sibling).json()["bookings"][0]["payment"] == "free"


def test_cancelling_the_free_class_gives_it_back(admin, family):
    student = add_student(family)
    booking = do_book(family, make_slot(admin), student).json()["bookings"][0]
    assert family.post(f"/api/account/bookings/{booking['id']}/cancel").json()["status"] == "cancelled"
    assert family.post(f"/api/account/bookings/{booking['id']}/cancel").status_code == 409
    again = make_slot(admin, start_date=next_weekday(3).isoformat())
    assert do_book(family, again, student).json()["bookings"][0]["payment"] == "free"
    assert family.get("/api/slots").json()[0]["booked_count"] == 0


def test_wrong_audience_age_mode_and_overlap(admin, family):
    boy, girl = add_student(family), add_student(family, first_name="Maryam", audience="sisters")
    teen = add_student(family, first_name="Ali", age_group="secondary")
    slot = make_slot(admin)
    assert "brothers" in do_book(family, slot, girl).json()["detail"]
    assert do_book(family, slot, teen).status_code == 409
    assert do_book(family, slot, boy, attend_mode="in_person").status_code == 409
    assert do_book(family, slot, boy).status_code == 201
    assert "already booked" in do_book(family, slot, boy).json()["detail"]


def test_last_place_goes_to_one_family(admin):
    slot = make_slot(admin, format="individual", capacity=9)
    assert slot["capacity"] == 1
    pairs = []
    for i in range(6):
        c = make_family(f"family{i}@example.com")
        pairs.append((c, add_student(c)))
    with ThreadPoolExecutor(6) as pool:
        codes = list(pool.map(lambda p: do_book(p[0], slot, p[1]).status_code, pairs))
    assert sorted(codes) == [201, 409, 409, 409, 409, 409]


def test_free_class_given_once_under_load(admin, family):
    student = add_student(family)
    slots = [make_slot(admin, start_date=next_weekday(d).isoformat()) for d in range(5)]
    cookie = dict(family.cookies)

    def go(slot):
        c = client()
        c.cookies.update(cookie)
        return do_book(c, slot, student).json()["bookings"][0]["payment"]

    with ThreadPoolExecutor(5) as pool:
        assert sorted(pool.map(go, slots)) == ["due"] * 4 + ["free"]


def test_whole_series(admin, family):
    body = slot_body(admin) | {"weekdays": [1], "end_date": (next_weekday(1) + timedelta(days=21)).isoformat()}
    assert len(admin.post("/api/admin/slots/series/preview", json=body).json()) == 4
    assert admin.post("/api/admin/slots/series", json=body).json() == {"created": 4, "skipped": 0}
    assert admin.post("/api/admin/slots/series", json=body).status_code == 409  # teacher busy
    student = add_student(family)
    slots = family.get("/api/slots").json()
    result = do_book(family, slots[0], student, whole_series=True).json()
    assert [b["payment"] for b in result["bookings"]] == ["free", "due", "due", "due"]
    # Cancelling the series tells the family once.
    gone = admin.delete(f"/api/admin/slots/{slots[1]['id']}?whole_series=true").json()
    assert gone == {"cancelled": 3, "families": 1}
    states = [b["status"] for b in family.get("/api/account/bookings").json()]
    assert states == ["confirmed", "cancelled", "cancelled", "cancelled"]


def test_series_avoids_prayer_and_jumuah(admin):
    friday = next_weekday(4)
    body = slot_body(admin) | {"weekdays": [4], "start_time": "13:00", "start_date": friday.isoformat(), "end_date": friday.isoformat()}
    plan = admin.post("/api/admin/slots/series/preview", json=body).json()
    assert plan[0]["skip"] and plan[0]["reason"] == "Overlaps Jumu'ah"
    assert admin.post("/api/admin/slots/series", json=body).status_code == 409
    assert admin.post("/api/admin/slots/series", json=body | {"skip_prayer_clashes": False}).status_code == 201


def test_request_offer_accept(admin, family):
    student = add_student(family)
    sent = family.post("/api/account/requests", json={"student_id": student["id"], "subject": "quran", "format": "individual", "mode": "online", "preferred_days": ["Tue"], "preferred_times": ["evening"]})
    assert sent.status_code == 201, sent.text
    rid = sent.json()["id"]
    assert family.post(f"/api/account/requests/{rid}/accept").status_code == 409
    offer = {k: slot_body(admin)[k] for k in ("course_id", "teacher_id", "start_date", "start_time", "duration_minutes", "meeting_link")}
    wrong = offer | {"course_id": course(admin, "adults")["id"]}
    assert admin.post(f"/api/admin/requests/{rid}/offer", json=wrong).status_code == 409
    assert admin.post(f"/api/admin/requests/{rid}/offer", json=offer).json()["status"] == "offered"
    assert family.post(f"/api/account/requests/{rid}/accept").json()["status"] == "accepted"
    assert family.post(f"/api/account/requests/{rid}/accept").status_code == 409
    assert family.get("/api/account/bookings").json()[0]["payment"] == "free"
    assert family.get("/api/slots").json() == []  # private class stays off the public timetable


def test_offer_fails_cleanly_if_time_is_taken(admin, family):
    student = add_student(family)
    rid = family.post("/api/account/requests", json={"student_id": student["id"], "subject": "quran", "format": "individual", "mode": "online", "preferred_days": ["Tue"], "preferred_times": ["evening"]}).json()["id"]
    offer = {k: slot_body(admin)[k] for k in ("course_id", "teacher_id", "start_date", "start_time", "duration_minutes")}
    admin.post(f"/api/admin/requests/{rid}/offer", json=offer)
    make_slot(admin)
    assert family.post(f"/api/account/requests/{rid}/accept").status_code == 409
    assert family.get("/api/account/requests").json()[0]["status"] == "offered"


def test_privacy_between_families(admin, family, visitor):
    student = add_student(family)
    slot = make_slot(admin)
    booking = do_book(family, slot, student).json()["bookings"][0]
    other = make_family("other@example.com")
    assert do_book(other, slot, student).status_code == 404
    assert other.post(f"/api/account/bookings/{booking['id']}/cancel").status_code == 404
    assert other.delete(f"/api/account/students/{student['id']}").status_code == 404
    assert "meeting_link" not in visitor.get("/api/slots").json()[0]


def test_admin_pages_are_closed_to_others(family, visitor):
    paths = [r.path for r in __import__("app.api.admin", fromlist=["router"]).router.routes]
    assert len(paths) > 40
    schema = visitor.get("/api/openapi.json").json()["paths"]
    for path, methods in schema.items():
        if not path.startswith("/api/admin"):
            continue
        for method in methods:
            url = path
            for part in ("slot_id", "booking_id", "request_id", "course_id", "teacher_id", "video_id", "post_id", "message_id"):
                url = url.replace("{" + part + "}", "1")
            assert visitor.request(method, url).status_code == 401, url
            assert family.request(method, url).status_code == 403, url


def test_forged_requests_blocked():
    bare = TestClient(app)
    login = {"email": "admin@example.com", "password": "admin-test-pass"}
    assert bare.post("/api/auth/login", json=login).status_code == 403
    assert client().post("/api/auth/login", json=login, headers={"Origin": "https://evil.example"}).status_code == 403


def test_password_reset(family, visitor, fresh):
    assert visitor.post("/api/auth/forgot", json={"email": "nobody@example.com"}).status_code == 204
    assert visitor.post("/api/auth/forgot", json={"email": "umm@example.com"}).status_code == 204
    token = fresh[-1]["button"][1].split("#")[1]
    assert visitor.post("/api/auth/reset", json={"token": token, "password": "a-new-password"}).status_code == 204
    assert visitor.post("/api/auth/reset", json={"token": token, "password": "a-new-password"}).status_code == 400
    assert family.get("/api/account/students").status_code == 401
    assert visitor.post("/api/auth/login", json={"email": "umm@example.com", "password": "a-new-password"}).status_code == 200


def test_login_is_rate_limited(visitor):
    codes = [visitor.post("/api/auth/login", json={"email": "admin@example.com", "password": "nope"}).status_code for _ in range(16)]
    assert codes[0] == 401 and codes[-1] == 429


def test_delete_account_removes_family(admin, family):
    student = add_student(family)
    do_book(family, make_slot(admin), student)
    assert family.post("/api/auth/delete-account", json={"password": "wrong"}).status_code == 400
    assert family.post("/api/auth/delete-account", json={"password": "a-good-password"}).status_code == 204
    assert admin.get("/api/admin/students").json() == []
    assert admin.get("/api/slots").json()[0]["booked_count"] == 0
    assert admin.post("/api/auth/delete-account", json={"password": "admin-test-pass"}).status_code == 409


def test_contact_reply_and_bot_trap(admin, visitor, fresh):
    data = {"name": "Ahmed", "email": "ahmed@example.com", "topic": "Fees and payment", "message": "How are fees arranged?"}
    assert visitor.post("/api/contact", json=data | {"website": "spam"}).status_code == 204
    assert visitor.post("/api/contact", json=data).status_code == 204
    inbox = admin.get("/api/admin/messages").json()
    assert len(inbox) == 1
    assert admin.post(f"/api/admin/messages/{inbox[0]['id']}/reply", json={"message": "Wa alaikum assalam"}).json()["status"] == "replied"
    assert fresh[-1]["to"] == "ahmed@example.com"


def test_content_drafts_and_uploads(admin, visitor):
    post = {"title": "Eid classes", "body": "Classes pause for Eid and return after.", "published": False}
    item = admin.post("/api/admin/posts", json=post).json()
    assert visitor.get("/api/posts/eid-classes").status_code == 404
    admin.put(f"/api/admin/posts/{item['id']}", json=post | {"published": True})
    assert visitor.get("/api/posts/eid-classes").status_code == 200
    bad = {"title": "Bad video", "subject": "quran", "source_url": "javascript:alert(1)"}
    assert admin.post("/api/admin/videos", json=bad).status_code == 422
    good = bad | {"source_url": "https://youtu.be/abcdefghijk", "published": True}
    assert admin.post("/api/admin/videos", json=good).status_code == 201
    picture = BytesIO()
    Image.new("RGB", (2400, 1200), "green").save(picture, "JPEG")
    url = admin.post("/api/admin/uploads/image", files={"file": ("me.jpg", picture.getvalue())}).json()["url"]
    assert visitor.get(url).headers["content-type"] == "image/webp"
    assert admin.post("/api/admin/uploads/image", files={"file": ("x.jpg", b"<script>")}).status_code == 415
    assert admin.post("/api/admin/uploads/video", files={"file": ("x.mp4", b"not a video at all")}).status_code == 415
    video = admin.post("/api/admin/uploads/video", files={"file": ("x.mp4", b"\x00\x00\x00\x18ftypmp42" + b"0" * 5000)}).json()["url"]
    part = visitor.get(video, headers={"Range": "bytes=0-99"})
    assert part.status_code == 206 and len(part.content) == 100


def test_booking_admin_actions(admin, family):
    student = add_student(family)
    booking = do_book(family, make_slot(admin), student).json()["bookings"][0]
    assert admin.patch(f"/api/admin/bookings/{booking['id']}", json={"status": "attended"}).status_code == 409
    assert admin.patch(f"/api/admin/bookings/{booking['id']}", json={"payment": "paid"}).json()["payment"] == "paid"
    assert len(admin.get("/api/admin/bookings?search=yusuf").json()) == 1
    assert admin.get("/api/admin/bookings?search=%25").json() == []
    assert admin.get("/api/admin/overview").json()["upcoming"][0]["booked_count"] == 1


def test_student_rules(family):
    bad = family.post("/api/account/students", json={"first_name": "A", "last_name": "B", "relation": "self", "age_group": "primary", "audience": "sisters"})
    assert bad.status_code == 422 and "Adults" in bad.json()["detail"]


def test_prayer_matches_the_mosque(visitor):
    config = DEFAULTS["prayer"]
    day = prayer.day_view(date(2026, 12, 25), config)
    assert day["begins"] == {"fajr": "06:22", "sunrise": "08:06", "dhuhr": "12:03", "asr": "13:40", "maghrib": "15:59", "isha": "17:20"}
    assert day["jumuah"] == ["12:05", "12:45", "13:25"] and "dhuhr" not in day["jamaat"]
    assert day["jamaat"]["maghrib"] == "16:04"
    # 18 October 2026, British Summer Time, as shown on the mosque's own site.
    october = prayer.day_view(date(2026, 10, 18), config)["begins"]
    assert (october["fajr"], october["dhuhr"], october["maghrib"]) == ("06:00", "12:48", "18:05")
    assert prayer.day_view(date(2026, 10, 18), config | {"asr": "mithl_2"})["begins"]["asr"] == "16:10"
    # The clocks change on 28 March in 2027, a day earlier than in 2026.
    assert prayer.day_view(date(2027, 3, 28), config)["begins"]["dhuhr"] == "13:08"
    assert prayer.day_view(date(2028, 2, 29), config)["begins"]["dhuhr"] == "12:16"
    # Old congregation times are hidden instead of being shown wrong.
    assert prayer.day_view(date(2027, 3, 5), config)["jamaat"] == {}
    assert len(visitor.get("/api/prayer?year=2027&month=2").json()["days"]) == 28


def test_prayer_settings_save(admin, visitor):
    body = admin.get("/api/admin/settings").json()["prayer"]
    body["adjust"]["isha"] = 5
    assert admin.put("/api/admin/settings/prayer", json=body).status_code == 200
    days = visitor.get("/api/prayer?year=2026&month=12").json()["days"]
    assert days[24]["begins"]["isha"] == "17:25"
    body["jumuah"] = ["25:99"]
    assert admin.put("/api/admin/settings/prayer", json=body).status_code == 422

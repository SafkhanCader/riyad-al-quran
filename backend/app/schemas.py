import re
from datetime import date, datetime, time
from typing import Annotated, Literal
from urllib.parse import urlparse

from pydantic import AfterValidator, BaseModel, ConfigDict, EmailStr, Field, StringConstraints, field_validator, model_validator

AgeGroup = Literal["primary", "secondary", "adults"]
Audience = Literal["brothers", "sisters"]
Format = Literal["individual", "group"]
Mode = Literal["online", "in_person"]
SlotMode = Literal["online", "in_person", "both"]
Subject = Literal["quran", "tajweed", "hifz", "islamic-studies", "arabic", "duas-salah"]
Level = Literal["beginner", "improver", "confident"]


def text(maximum: int, minimum: int = 0):
    return Annotated[str, StringConstraints(strip_whitespace=True, min_length=minimum, max_length=maximum)]


def _web_link(value: str) -> str:
    if not value or value.startswith("/uploads/"):
        return value
    parts = urlparse(value)
    if parts.scheme != "https" or not parts.netloc:
        raise ValueError("Enter a full link that starts with https://")
    return value


Link = Annotated[text(500), AfterValidator(_web_link)]
Phone = Annotated[text(40), AfterValidator(lambda v: _phone(v))]


def _phone(value: str) -> str:
    if value and not re.fullmatch(r"[+()\d\s-]{7,40}", value):
        raise ValueError("Enter a valid phone number")
    return value


class Out(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# Accounts
class RegisterIn(BaseModel):
    name: text(120, 2)
    email: EmailStr
    phone: Phone = ""
    password: Annotated[str, Field(min_length=10, max_length=128)]
    is_adult: bool
    accept_terms: bool

    @model_validator(mode="after")
    def confirmations(self):
        if not self.is_adult:
            raise ValueError("The account holder must be 18 or over")
        if not self.accept_terms:
            raise ValueError("Please accept the terms and privacy notice")
        return self


class LoginIn(BaseModel):
    email: EmailStr
    password: Annotated[str, Field(max_length=128)]


class ForgotIn(BaseModel):
    email: EmailStr


class ResetIn(BaseModel):
    token: text(100, 20)
    password: Annotated[str, Field(min_length=10, max_length=128)]


class ProfileIn(BaseModel):
    name: text(120, 2)
    phone: Phone = ""


class PasswordIn(BaseModel):
    current_password: Annotated[str, Field(max_length=128)]
    new_password: Annotated[str, Field(min_length=10, max_length=128)]


class DeleteAccountIn(BaseModel):
    password: Annotated[str, Field(max_length=128)]


class UserOut(Out):
    id: int
    name: str
    email: str
    phone: str
    role: str


class StudentIn(BaseModel):
    first_name: text(60, 1)
    last_name: text(60, 1)
    relation: Literal["self", "child"]
    age_group: AgeGroup
    audience: Audience
    level: Level = "beginner"
    notes: text(600) = ""

    @model_validator(mode="after")
    def adult_self(self):
        if self.relation == "self" and self.age_group != "adults":
            raise ValueError("Choose Adults when you are booking for yourself")
        if self.relation == "child" and self.age_group == "adults":
            raise ValueError("Choose Primary or Secondary for a child")
        return self


class StudentOut(Out):
    id: int
    first_name: str
    last_name: str
    relation: str
    age_group: str
    audience: str
    level: str
    notes: str


# Public content
class TeacherOut(Out):
    id: int
    name: str
    title: str
    bio: str
    photo_url: str
    is_lead: bool
    active: bool
    sort: int


class CourseOut(Out):
    id: int
    slug: str
    title: str
    subject: str
    age_group: str
    level: str
    summary: str
    description: str
    outcomes: list[str]
    formats: list[str]
    duration_minutes: int
    published: bool
    sort: int


class CourseBrief(Out):
    id: int
    slug: str
    title: str
    subject: str
    age_group: str


class TeacherBrief(Out):
    id: int
    name: str


class SlotOut(Out):
    id: int
    starts_at: datetime
    ends_at: datetime
    format: str
    mode: str
    audience: str
    capacity: int
    booked_count: int
    series_id: str | None
    location: str
    course: CourseBrief
    teacher: TeacherBrief


class BookingOut(Out):
    id: int
    reference: str
    attend_mode: str
    status: str
    payment: str
    note: str
    cancelled_by: str
    created_at: datetime
    student: StudentOut
    slot: SlotOut
    meeting_link: str = ""
    can_cancel: bool = False


class BookingIn(BaseModel):
    slot_id: int
    student_id: int
    attend_mode: Mode
    note: text(600) = ""
    whole_series: bool = False


class RequestIn(BaseModel):
    student_id: int
    subject: Subject
    format: Format
    mode: Mode
    preferred_days: Annotated[
        list[Literal["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]], Field(min_length=1, max_length=7)
    ]
    preferred_times: Annotated[
        list[Literal["morning", "afternoon", "evening"]], Field(min_length=1, max_length=3)
    ]
    message: text(1000) = ""


class RequestOut(Out):
    id: int
    reference: str
    subject: str
    format: str
    mode: str
    preferred_days: list[str]
    preferred_times: list[str]
    message: str
    status: str
    reply: str
    offer: dict | None
    created_at: datetime
    student: StudentOut


class ContactIn(BaseModel):
    name: text(120, 2)
    email: EmailStr
    phone: Phone = ""
    topic: Literal["Classes and booking", "Fees and payment", "Safeguarding", "Teaching with us", "Something else"]
    message: text(3000, 10)
    website: text(200) = ""  # Hidden from people; only bots fill it in.


class VideoOut(Out):
    id: int
    slug: str
    title: str
    description: str
    subject: str
    age_group: str
    source_url: str
    thumbnail_url: str
    published: bool
    published_at: datetime | None


class PostBrief(Out):
    id: int
    slug: str
    title: str
    excerpt: str
    cover_url: str
    category: str
    author: str
    published: bool
    published_at: datetime | None


class PostOut(PostBrief):
    body: str


# Admin
class TeacherIn(BaseModel):
    name: text(120, 2)
    title: text(120) = ""
    bio: text(4000) = ""
    photo_url: Link = ""
    is_lead: bool = False
    active: bool = True
    sort: int = 0


class CourseIn(BaseModel):
    title: text(160, 3)
    subject: Subject
    age_group: AgeGroup
    level: text(80, 1) = "All levels"
    summary: text(300, 10)
    description: text(5000) = ""
    outcomes: Annotated[list[text(200, 1)], Field(max_length=12)] = []
    formats: Annotated[list[Format], Field(min_length=1, max_length=2)]
    duration_minutes: Annotated[int, Field(ge=15, le=240)]
    published: bool = True
    sort: int = 0


class SlotIn(BaseModel):
    course_id: int
    teacher_id: int
    start_date: date
    start_time: time
    duration_minutes: Annotated[int, Field(ge=15, le=240)]
    format: Format
    mode: SlotMode
    audience: Audience
    capacity: Annotated[int, Field(ge=1, le=100)] = 1
    meeting_link: Link = ""
    location: text(300) = ""

    @model_validator(mode="after")
    def one_to_one(self):
        if self.format == "individual":
            self.capacity = 1
        return self


class SeriesIn(SlotIn):
    end_date: date
    weekdays: Annotated[list[Annotated[int, Field(ge=0, le=6)]], Field(min_length=1, max_length=7)]
    skip_prayer_clashes: bool = True

    @model_validator(mode="after")
    def sensible_range(self):
        if self.end_date < self.start_date:
            raise ValueError("The last date must be on or after the first date")
        if (self.end_date - self.start_date).days > 190:
            raise ValueError("Create up to six months of classes at a time")
        return self


class SlotPatch(BaseModel):
    meeting_link: Link | None = None
    location: text(300) | None = None
    capacity: Annotated[int, Field(ge=1, le=100)] | None = None
    teacher_id: int | None = None
    whole_series: bool = False


class AdminSlotOut(SlotOut):
    meeting_link: str
    status: str
    private: bool
    clash: str | None = None


class OwnerOut(Out):
    id: int
    name: str
    email: str
    phone: str


class AdminBookingOut(BookingOut):
    admin_note: str
    user: OwnerOut


class AdminBookingPatch(BaseModel):
    status: Literal["confirmed", "attended", "missed", "cancelled"] | None = None
    payment: Literal["free", "due", "paid", "waived"] | None = None
    admin_note: text(1000) | None = None


class AdminBookingIn(BookingIn):
    pass


class AdminRequestOut(RequestOut):
    user: OwnerOut


class OfferIn(BaseModel):
    course_id: int
    teacher_id: int
    start_date: date
    start_time: time
    duration_minutes: Annotated[int, Field(ge=15, le=240)]
    meeting_link: Link = ""
    location: text(300) = ""
    reply: text(1000) = ""


class DeclineIn(BaseModel):
    reply: text(1000, 5)


class AdminStudentOut(StudentOut):
    user: OwnerOut
    created_at: datetime
    bookings: int = 0


class MessageOut(Out):
    id: int
    name: str
    email: str
    phone: str
    topic: str
    message: str
    status: str
    replies: list[dict]
    created_at: datetime


class MessageStatusIn(BaseModel):
    status: Literal["new", "replied", "closed"]


class ReplyIn(BaseModel):
    message: text(4000, 2)


_VIDEO_HOSTS = {"youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be", "vimeo.com", "www.vimeo.com", "player.vimeo.com", "www.youtube-nocookie.com"}


class VideoIn(BaseModel):
    title: text(160, 3)
    description: text(3000) = ""
    subject: Subject
    age_group: Literal["all", "primary", "secondary", "adults"] = "all"
    source_url: text(500, 5)
    thumbnail_url: Link = ""
    published: bool = False

    @field_validator("source_url")
    @classmethod
    def known_host(cls, value: str) -> str:
        if value.startswith("/uploads/"):
            return value
        parts = urlparse(value)
        if parts.scheme != "https" or parts.hostname not in _VIDEO_HOSTS:
            raise ValueError("Use a YouTube or Vimeo link, or upload a video file")
        return value


class PostIn(BaseModel):
    title: text(160, 3)
    excerpt: text(300) = ""
    body: text(60000, 20)
    cover_url: Link = ""
    category: text(60, 2) = "Learning"
    author: text(120, 2) = "Riyad al-Quran"
    published: bool = False


class ContactSettings(BaseModel):
    email: EmailStr | Literal[""] = ""
    phone: Phone = ""
    address: text(300) = ""
    area: text(120) = ""
    hours: text(300) = ""
    announcement: text(200) = ""


def _clock(value: str) -> str:
    if not re.fullmatch(r"([01]\d|2[0-3]):[0-5]\d", value):
        raise ValueError("Use 24-hour times such as 13:30")
    return value


def _jamaat(value: str) -> str:
    if value and not re.fullmatch(r"\+\d{1,3}", value):
        _clock(value)
    return value


Clock = Annotated[text(5), AfterValidator(_clock)]
JamaatTime = Annotated[text(5), AfterValidator(_jamaat)]
Minutes = Annotated[int, Field(ge=-60, le=60)]


class BookingSettings(BaseModel):
    notice_hours: Annotated[int, Field(ge=0, le=168)]
    cancel_hours: Annotated[int, Field(ge=0, le=168)]
    prayer_gap_minutes: Annotated[int, Field(ge=0, le=90)]
    jumuah_from: Clock
    jumuah_to: Clock

    @model_validator(mode="after")
    def order(self):
        if self.jumuah_to <= self.jumuah_from:
            raise ValueError("Jumu'ah must end after it starts")
        return self


class Adjust(BaseModel):
    fajr: Minutes = 0
    sunrise: Minutes = 0
    dhuhr: Minutes = 0
    asr: Minutes = 0
    maghrib: Minutes = 0
    isha: Minutes = 0


class Jamaat(BaseModel):
    fajr: JamaatTime = ""
    dhuhr: JamaatTime = ""
    asr: JamaatTime = ""
    maghrib: JamaatTime = ""
    isha: JamaatTime = ""


class PrayerSettings(BaseModel):
    mosque_name: text(120, 2)
    mosque_address: text(300) = ""
    mosque_url: Link = ""
    source_note: text(200) = ""
    asr: Literal["mithl_1", "mithl_2"]
    hijri_offset: Annotated[int, Field(ge=-2, le=2)]
    adjust: Adjust
    jamaat: Jamaat
    jumuah: Annotated[list[Clock], Field(max_length=5)]
    jamaat_checked_on: date

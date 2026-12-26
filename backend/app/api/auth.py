from datetime import timedelta

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, Response
from sqlalchemy import delete, func, select
from sqlalchemy.exc import IntegrityError

from ..core.config import settings
from ..core.db import utcnow
from ..core.deps import COOKIE, DB, CurrentUser, RateLimit, optional_user
from ..core.security import DUMMY_HASH, hash_password, hash_token, new_token, verify_password
from ..models import AuthSession, Booking, ResetToken, User
from ..schemas import DeleteAccountIn, ForgotIn, LoginIn, PasswordIn, ProfileIn, RegisterIn, ResetIn, UserOut
from ..services.booking import release
from ..services.email import send_email

router = APIRouter(prefix="/auth", tags=["auth"])
SESSION_DAYS = 14


def start_session(db: DB, response: Response, user: User) -> None:
    token = new_token()
    db.execute(delete(AuthSession).where(AuthSession.expires_at < utcnow()))
    db.add(AuthSession(token_hash=hash_token(token), user_id=user.id, expires_at=utcnow() + timedelta(days=SESSION_DAYS)))
    db.commit()
    response.set_cookie(
        COOKIE,
        token,
        max_age=SESSION_DAYS * 86400,
        httponly=True,
        secure=settings.is_production,
        samesite="lax",
        path="/",
    )


@router.get("/me", response_model=UserOut | None)
def me(user: User | None = Depends(optional_user)):
    return user


@router.post("/register", response_model=UserOut, status_code=201, dependencies=[Depends(RateLimit("register", 10, 3600))])
def register(data: RegisterIn, db: DB, response: Response, tasks: BackgroundTasks):
    email = data.email.lower()
    if db.scalar(select(User.id).where(User.email == email)):
        raise HTTPException(409, "There is already an account with this email. Please sign in instead.")
    user = User(
        email=email,
        name=data.name,
        phone=data.phone,
        password_hash=hash_password(data.password),
        terms_accepted_at=utcnow(),
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "There is already an account with this email. Please sign in instead.") from None
    start_session(db, response, user)
    tasks.add_task(
        send_email,
        user.email,
        "Welcome to Riyad al-Quran",
        [
            f"Assalamu alaikum {user.name},",
            "Your account is ready. Add yourself or your children as students, then choose a class time.",
            "Each student's first class is free.",
        ],
        ("Add a student", "/account/students"),
    )
    return user


@router.post("/login", response_model=UserOut, dependencies=[Depends(RateLimit("login", 15, 900))])
def login(data: LoginIn, db: DB, response: Response):
    user = db.scalar(select(User).where(User.email == data.email.lower()))
    if not verify_password(data.password, user.password_hash if user else DUMMY_HASH) or not user:
        raise HTTPException(401, "That email and password do not match. Please try again.")
    start_session(db, response, user)
    return user


@router.post("/logout", status_code=204)
def logout(request: Request, response: Response, db: DB):
    token = request.cookies.get(COOKIE)
    if token:
        db.execute(delete(AuthSession).where(AuthSession.token_hash == hash_token(token)))
        db.commit()
    response.delete_cookie(COOKIE, path="/")


@router.post("/forgot", status_code=204, dependencies=[Depends(RateLimit("forgot", 5, 3600))])
def forgot(data: ForgotIn, db: DB, tasks: BackgroundTasks):
    user = db.scalar(select(User).where(User.email == data.email.lower()))
    if user:
        token = new_token()
        db.execute(delete(ResetToken).where(ResetToken.user_id == user.id))
        db.add(ResetToken(token_hash=hash_token(token), user_id=user.id, expires_at=utcnow() + timedelta(hours=1)))
        db.commit()
        tasks.add_task(
            send_email,
            user.email,
            "Reset your Riyad al-Quran password",
            [
                f"Assalamu alaikum {user.name},",
                "Use the button below to choose a new password. It works for one hour.",
                "If you did not ask for this, you can ignore this email.",
            ],
            ("Choose a new password", f"/reset-password#{token}"),
        )


@router.post("/reset", status_code=204, dependencies=[Depends(RateLimit("reset", 10, 3600))])
def reset(data: ResetIn, db: DB):
    row = db.get(ResetToken, hash_token(data.token))
    if not row or row.expires_at < utcnow():
        raise HTTPException(400, "This link has expired. Please ask for a new one.")
    user = db.get(User, row.user_id)
    user.password_hash = hash_password(data.password)
    db.delete(row)
    db.execute(delete(AuthSession).where(AuthSession.user_id == user.id))
    db.commit()


@router.put("/profile", response_model=UserOut)
def update_profile(data: ProfileIn, db: DB, user: CurrentUser):
    user.name, user.phone = data.name, data.phone
    db.commit()
    return user


@router.put("/password", status_code=204, dependencies=[Depends(RateLimit("password", 10, 900))])
def change_password(data: PasswordIn, request: Request, db: DB, user: CurrentUser):
    if not verify_password(data.current_password, user.password_hash):
        raise HTTPException(400, "Your current password is not correct.")
    user.password_hash = hash_password(data.new_password)
    db.execute(
        delete(AuthSession).where(
            AuthSession.user_id == user.id, AuthSession.token_hash != hash_token(request.cookies[COOKIE])
        )
    )
    db.commit()


@router.post("/delete-account", status_code=204, dependencies=[Depends(RateLimit("delete", 10, 900))])
def delete_account(data: DeleteAccountIn, response: Response, db: DB, user: CurrentUser):
    if not verify_password(data.password, user.password_hash):
        raise HTTPException(400, "Your password is not correct.")
    if user.role == "admin" and db.scalar(select(func.count(User.id)).where(User.role == "admin")) == 1:
        raise HTTPException(409, "This is the only administrator account, so it cannot be deleted.")
    for booking in db.scalars(select(Booking).where(Booking.user_id == user.id, Booking.status == "confirmed")).all():
        release(db, booking, "family")
    db.delete(user)
    db.commit()
    response.delete_cookie(COOKIE, path="/")

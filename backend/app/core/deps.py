import base64
import hashlib
import hmac
import json
import time
from collections import defaultdict, deque
from typing import Annotated

from fastapi import Depends, HTTPException, Request
from sqlalchemy.orm import Session

from ..models import AuthSession, User
from .config import settings
from .db import get_db, utcnow
from .security import hash_token

COOKIE = "riyad_session"
DB = Annotated[Session, Depends(get_db)]


def optional_user(request: Request, db: DB) -> User | None:
    token = request.cookies.get(COOKIE)
    if not token:
        return None
    session = db.get(AuthSession, hash_token(token))
    if not session or session.expires_at < utcnow():
        return None
    return session.user


def current_user(user: Annotated[User | None, Depends(optional_user)]) -> User:
    if not user:
        raise HTTPException(401, "Please sign in to continue.")
    return user


def admin_user(user: Annotated[User, Depends(current_user)]) -> User:
    if user.role != "admin":
        raise HTTPException(403, "This page is for the administrator.")
    return user


CurrentUser = Annotated[User, Depends(current_user)]
AdminUser = Annotated[User, Depends(admin_user)]


def from_netlify(request: Request) -> bool:
    """Checks Netlify's signature, so nobody calling the API directly can pretend to be another visitor."""
    try:
        signed, _, signature = request.headers.get("x-nf-sign", "").rpartition(".")
        expected = base64.urlsafe_b64encode(hmac.new(settings.api_signature_token.encode(), signed.encode(), hashlib.sha256).digest()).rstrip(b"=")
        if not settings.api_signature_token or not hmac.compare_digest(expected, signature.rstrip("=").encode()):
            return False
        body = signed.split(".")[1]
        return json.loads(base64.urlsafe_b64decode(body + "=" * (-len(body) % 4)))["exp"] > time.time()
    except (ValueError, KeyError, IndexError, TypeError):
        return False

def client_ip(request: Request) -> str:
    # Railway sees Netlify's address for everyone, so the visitor's own comes from Netlify.
    if (visitor := request.headers.get("x-nf-client-connection-ip")) and from_netlify(request):
        return visitor
    if settings.trusted_proxies > 0:
        chain = [p.strip() for p in request.headers.get("x-forwarded-for", "").split(",") if p.strip()]
        if len(chain) >= settings.trusted_proxies:
            return chain[-settings.trusted_proxies]
    return request.client.host if request.client else "unknown"


class RateLimit:
    """Small in-memory limiter. Enough for one server process; use Redis if you ever run several."""

    store: dict[str, deque] = defaultdict(deque)

    def __init__(self, name: str, limit: int, seconds: int):
        self.name, self.limit, self.seconds = name, limit, seconds

    def __call__(self, request: Request) -> None:
        now = time.monotonic()
        if len(self.store) > 10_000:
            self.store.clear()
        hits = self.store[f"{self.name}:{client_ip(request)}"]
        while hits and hits[0] < now - self.seconds:
            hits.popleft()
        if len(hits) >= self.limit:
            raise HTTPException(429, "Too many attempts. Please wait a few minutes and try again.")
        hits.append(now)

import os
import tempfile

folder = tempfile.mkdtemp(prefix="riyad-tests-")
os.environ.update(
    ENVIRONMENT="development",
    DATABASE_URL=os.environ.get("TEST_DATABASE_URL", f"sqlite:///{folder}/test.db"),
    UPLOAD_DIR=f"{folder}/uploads",
    SITE_URL="http://localhost:5173",
    ADMIN_EMAIL="admin@example.com",
    ADMIN_PASSWORD="admin-test-pass",
    RESEND_API_KEY="",
)

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.core.db import Base, SessionLocal, engine  # noqa: E402
from app.core.deps import RateLimit  # noqa: E402
from app.main import app  # noqa: E402
from app.services import booking, email  # noqa: E402
from app.setup import ensure_admin, ensure_content  # noqa: E402

HEADERS = {"X-Requested-With": "riyad"}


@pytest.fixture(autouse=True)
def fresh(monkeypatch):
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    RateLimit.store.clear()
    with SessionLocal() as db:
        ensure_admin(db, False)
        ensure_content(db)
    sent = []

    def capture(to, subject, lines, button=None, reply_to=""):
        sent.append({"to": to, "subject": subject, "text": "\n".join(lines), "button": button})
        return True

    import app.api.account as account
    import app.api.admin as admin
    import app.api.auth as auth
    import app.api.public as public

    for module in (account, admin, auth, public, booking, email):
        monkeypatch.setattr(module, "send_email", capture)
    return sent


def client() -> TestClient:
    return TestClient(app, headers=HEADERS)


@pytest.fixture
def visitor():
    return client()


@pytest.fixture
def admin():
    c = client()
    assert c.post("/api/auth/login", json={"email": "admin@example.com", "password": "admin-test-pass"}).status_code == 200
    return c


def make_family(email="umm@example.com"):
    c = client()
    r = c.post("/api/auth/register", json={"name": "Umm Yusuf", "email": email, "phone": "07700 900123", "password": "a-good-password", "is_adult": True, "accept_terms": True})
    assert r.status_code == 201, r.text
    return c


def add_student(c, **over):
    data = {"first_name": "Yusuf", "last_name": "Khan", "relation": "child", "age_group": "primary", "audience": "brothers", **over}
    r = c.post("/api/account/students", json=data)
    assert r.status_code == 201, r.text
    return r.json()


@pytest.fixture
def family():
    return make_family()

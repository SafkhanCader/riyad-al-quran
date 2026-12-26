import html
import logging
import re
from datetime import datetime

import httpx

from ..core.config import BACKEND_DIR, settings
from .prayer import LONDON

log = logging.getLogger("riyad.email")


def when(moment: datetime) -> str:
    local = moment.astimezone(LONDON)
    return f"{local:%A} {local.day} {local:%B %Y} at {local:%H:%M}"


def _render(lines: list[str], button: tuple[str, str] | None) -> str:
    body = "".join(
        f'<p style="margin:0 0 16px;white-space:pre-line">{html.escape(line)}</p>' for line in lines if line
    )
    if button:
        label, path = button
        url = html.escape(settings.site_url.rstrip("/") + path, quote=True)
        body += (
            f'<p style="margin:24px 0"><a href="{url}" style="background:#0f5747;color:#ffffff;'
            f'padding:12px 20px;border-radius:6px;text-decoration:none;font-weight:600">{html.escape(label)}</a></p>'
        )
    return (
        '<div style="background:#eef4f1;padding:32px 16px;font-family:Arial,sans-serif;color:#12302a">'
        '<div style="max-width:560px;margin:auto;background:#ffffff;padding:32px;border-top:4px solid #b88a2d">'
        '<p style="font-size:20px;font-weight:700;color:#0f5747;margin:0 0 24px">Riyad al-Quran</p>'
        f'<div style="font-size:16px;line-height:1.6">{body}</div></div></div>'
    )


def send_email(
    to: str,
    subject: str,
    lines: list[str],
    button: tuple[str, str] | None = None,
    reply_to: str = "",
) -> bool:
    """Sends through Resend, or writes to backend/outbox when no key is set. Never raises."""
    if not to:
        return False
    subject = " ".join(subject.split())
    text = "\n\n".join(line for line in lines if line)
    if button:
        text += f"\n\n{button[0]}: {settings.site_url.rstrip('/')}{button[1]}"
    try:
        if not settings.resend_api_key:
            if settings.is_production:
                log.error("RESEND_API_KEY is not set, so an email was not sent: %s", subject)
                return False
            folder = BACKEND_DIR / "outbox"
            folder.mkdir(exist_ok=True)
            name = re.sub(r"[^a-z0-9]+", "-", subject.lower()).strip("-")[:60]
            path = folder / f"{datetime.now():%Y%m%d-%H%M%S-%f}-{name}.txt"
            path.write_text(f"To: {to}\nSubject: {subject}\n\n{text}\n", encoding="utf-8")
            return True
        payload = {
            "from": settings.email_from,
            "to": [to],
            "subject": subject,
            "text": text,
            "html": _render(lines, button),
        }
        if reply_to:
            payload["reply_to"] = reply_to
        response = httpx.post(
            "https://api.resend.com/emails",
            headers={"Authorization": f"Bearer {settings.resend_api_key}"},
            json=payload,
            timeout=15,
        )
        response.raise_for_status()
        return True
    except Exception:
        log.exception("Email failed: %s", subject)
        return False


def notify_admin(subject: str, lines: list[str], path: str = "/admin", reply_to: str = "") -> bool:
    return send_email(
        settings.admin_notify_email or settings.admin_email, subject, lines, ("Open the admin panel", path), reply_to
    )

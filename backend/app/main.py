from pathlib import Path

from fastapi import APIRouter, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text

from .api import account, admin, auth, public
from .core.config import BACKEND_DIR, settings
from .core.db import engine

app = FastAPI(
    title="Riyad al-Quran API",
    docs_url=None if settings.is_production else "/api/docs",
    openapi_url=None if settings.is_production else "/api/openapi.json",
    redoc_url=None,
)

SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}
CSP = (
    "default-src 'self'; img-src 'self' data:; media-src 'self'; font-src 'self'; "
    "style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; "
    "frame-src https://www.youtube-nocookie.com https://player.vimeo.com; "
    "object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'"
)


@app.middleware("http")
async def protect(request: Request, call_next):
    # Browsers will not let another website add this header, so forged requests stop here.
    if request.url.path.startswith("/api/") and request.method not in SAFE_METHODS:
        origin = request.headers.get("origin")
        if request.headers.get("x-requested-with") != "riyad" or (origin and origin not in settings.origins):
            return JSONResponse({"detail": "This request was blocked. Refresh the page and try again."}, 403)
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
    if settings.is_production:
        response.headers.setdefault("Strict-Transport-Security", "max-age=31536000")
    if request.url.path.startswith("/api/"):
        response.headers.setdefault("Cache-Control", "no-store")
    if not request.url.path.startswith("/api/docs"):
        response.headers.setdefault("Content-Security-Policy", CSP)
    return response


@app.exception_handler(RequestValidationError)
async def friendly_validation(_request: Request, error: RequestValidationError):
    """Turns validation errors into one sentence plus a message per field."""
    fields = {}
    for item in error.errors():
        path = [str(p) for p in item["loc"] if p not in ("body", "query", "path")]
        message = item["msg"].removeprefix("Value error, ")
        fields[".".join(path) or "form"] = message[:1].upper() + message[1:]
    first = next(iter(fields.items()), ("form", "Please check the form."))
    label = "" if first[0] == "form" else first[0].split(".")[0].replace("_", " ").capitalize() + ": "
    return JSONResponse({"detail": label + first[1], "fields": fields}, 422)


api = APIRouter(prefix="/api")
for module in (public, auth, account, admin):
    api.include_router(module.router)


@api.get("/health", include_in_schema=False)
def health():
    with engine.connect() as connection:
        connection.execute(text("SELECT 1"))
    return {"status": "ok"}


@api.api_route("/{path:path}", methods=["GET", "POST", "PUT", "PATCH", "DELETE"], include_in_schema=False)
def unknown(path: str):
    return JSONResponse({"detail": "Not found."}, 404)


app.include_router(api)

settings.upload_path.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=settings.upload_path), name="uploads")

# In production the API can also serve the built website, so one service runs everything.
DIST: Path = BACKEND_DIR.parent / "frontend" / "dist"
if (DIST / "index.html").exists():
    app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")

    SITE = settings.site_url.rstrip("/")
    # Link previews need the full address of the share picture.
    INDEX = (DIST / "index.html").read_text(encoding="utf-8").replace('content="/og.png"', f'content="{SITE}/og.png"')

    @app.get("/robots.txt", include_in_schema=False)
    def robots():
        rules = "User-agent: *\nDisallow: /admin\nDisallow: /account\nDisallow: /book\n"
        return PlainTextResponse(f"{rules}Sitemap: {SITE}/sitemap.xml\n")

    @app.get("/sitemap.xml", include_in_schema=False)
    def sitemap_redirect():
        from .core.db import SessionLocal

        with SessionLocal() as db:
            return public.sitemap(db)

    @app.get("/{path:path}", include_in_schema=False)
    def website(path: str):
        target = (DIST / path).resolve()
        if path not in ("", "index.html") and target.is_file() and target.is_relative_to(DIST.resolve()):
            return FileResponse(target)
        return HTMLResponse(INDEX, headers={"Cache-Control": "no-cache"})

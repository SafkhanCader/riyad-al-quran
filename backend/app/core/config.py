from functools import lru_cache
from pathlib import Path

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BACKEND_DIR / ".env", extra="ignore")

    environment: str = "development"
    database_url: str = "sqlite:///./riyad.db"
    site_url: str = "http://localhost:5173"
    extra_origins: str = ""
    admin_name: str = "Badiudeen Abdul Samed"
    admin_email: str = "admin@example.com"
    admin_password: str = ""
    resend_api_key: str = ""
    email_from: str = "Riyad al-Quran <no-reply@example.com>"
    admin_notify_email: str = ""
    upload_dir: str = "uploads"
    max_video_mb: int = 300
    trusted_proxies: int = 0
    # The same secret is set in Netlify, which signs each request with it.
    api_signature_token: str = ""

    @field_validator("database_url")
    @classmethod
    def normalise_database_url(cls, value: str) -> str:
        # Hosts hand out postgres:// or postgresql://; SQLAlchemy needs the driver named.
        for prefix in ("postgres://", "postgresql://"):
            if value.startswith(prefix):
                return "postgresql+psycopg://" + value[len(prefix):]
        if value.startswith("sqlite:///./"):
            return f"sqlite:///{(BACKEND_DIR / value[len('sqlite:///./'):]).as_posix()}"
        return value

    @property
    def is_production(self) -> bool:
        return self.environment.lower() == "production"

    @property
    def upload_path(self) -> Path:
        path = Path(self.upload_dir)
        return path if path.is_absolute() else BACKEND_DIR / path

    @property
    def origins(self) -> list[str]:
        extra = [o.strip().rstrip("/") for o in self.extra_origins.split(",") if o.strip()]
        return [self.site_url.rstrip("/"), *extra]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()

from pathlib import Path
from typing import List
from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_INSECURE_SECRET = "change-me-in-production"

# Environments that must serve traffic only with hardened, non-default secrets and
# an explicit CORS allowlist. Startup fails closed when these conditions are unmet.
_FAIL_CLOSED_ENVIRONMENTS = {"staging", "production"}

# Resolve env files by absolute path so they load no matter the working directory
# (uvicorn is typically launched from apps/api, but the env files live at the repo root).
# In the repo, config.py lives at <root>/apps/api/config.py, so parents[2] is the
# repo root. In the Docker image it is /app/config.py with no repo above it; fall
# back to the API directory there (the host injects env vars, no files needed).
_CONFIG_FILE = Path(__file__).resolve()
_API_DIR = _CONFIG_FILE.parent
_REPO_ROOT = _CONFIG_FILE.parents[2] if len(_CONFIG_FILE.parents) > 2 else _API_DIR
# Later files override earlier ones; the user's real config is the root .env.local.
_ENV_FILES = (
    _REPO_ROOT / ".env",
    _API_DIR / ".env",
    _API_DIR / ".env.local",
    _REPO_ROOT / ".env.local",
)


class Settings(BaseSettings):
    # Database - defaults to SQLite so it works locally with zero setup
    # Switch to postgresql://user:pass@host/db for production
    DATABASE_URL: str = "sqlite:///./iterra.db"

    # Redis
    REDIS_URL: str = "redis://localhost:6379/0"
    CELERY_BROKER_URL: str = "redis://localhost:6379/0"
    CELERY_RESULT_BACKEND: str = "redis://localhost:6379/1"
    MEDIA_STORAGE_DIR: str = "uploads"
    MEDIA_PUBLIC_URL_PREFIX: str = "/api/v1/content/media-file"
    MEDIA_MAX_BYTES: int = 5 * 1024 * 1024

    # Auth
    SECRET_KEY: str = _INSECURE_SECRET

    @field_validator("SECRET_KEY")
    @classmethod
    def secret_key_must_be_changed(cls, v: str) -> str:
        import os
        if v == _INSECURE_SECRET and os.getenv("ENVIRONMENT", "development") == "production":
            raise ValueError(
                "SECRET_KEY must be set to a secure random value in production. "
                "Generate one with: python -c \"import secrets; print(secrets.token_hex(32))\""
            )
        return v
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours
    ALGORITHM: str = "HS256"
    # Dedicated key for encrypting OAuth tokens / credentials at rest. When unset,
    # encryption falls back to the SECRET_KEY-derived key (see app.core.security).
    # Setting this lets token encryption use a separate secret from JWT signing.
    TOKEN_ENCRYPTION_KEY: str = ""
    GOOGLE_CLIENT_ID: str = ""
    GOOGLE_CLIENT_SECRET: str = ""
    GOOGLE_REDIRECT_URI: str = "http://localhost:8000/api/v1/auth/google/callback"
    LINKEDIN_CLIENT_ID: str = ""
    LINKEDIN_CLIENT_SECRET: str = ""
    LINKEDIN_REDIRECT_URI: str = ""
    # Google Drive OAuth (separate redirect from Google auth login)
    GOOGLE_DRIVE_REDIRECT_URI: str = "http://localhost:8000/api/v1/social/callback/google-drive"
    # LinkedIn scraper session cookie (alternative to username/password)
    LINKEDIN_SESSION_COOKIE: str = ""
    ENABLE_LINKEDIN_SYNC: bool = False
    # Twitter / X OAuth 2.0 (PKCE)
    TWITTER_CLIENT_ID: str = ""
    TWITTER_CLIENT_SECRET: str = ""
    TWITTER_REDIRECT_URI: str = "http://localhost:8000/api/v1/connect/twitter/callback"
    # Instagram (Meta) OAuth
    INSTAGRAM_APP_ID: str = ""
    INSTAGRAM_APP_SECRET: str = ""
    INSTAGRAM_REDIRECT_URI: str = "http://localhost:8000/api/v1/connect/instagram/callback"
    # Admin access - comma-separated list of emails that can use /admin/ endpoints
    ADMIN_EMAILS: str = ""
    FRONTEND_URL: str = "http://localhost:3000"
    WAITLIST_TOTAL_SEATS: int = 100
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USERNAME: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_USE_TLS: bool = True
    MAIL_FROM: str = ""
    REPLY_TO_EMAIL: str = ""

    # Supabase - used by the backend to verify Supabase-issued JWTs
    # Find this in: Supabase Dashboard → Project Settings → API → JWT Settings → JWT Secret
    SUPABASE_JWT_SECRET: str = ""
    SUPABASE_URL: str = ""
    NEXT_PUBLIC_SUPABASE_URL: str = ""
    # Public Supabase API key used when validating a user JWT through Supabase Auth.
    # `NEXT_PUBLIC_SUPABASE_ANON_KEY` is accepted so Docker can share the web env file.
    SUPABASE_ANON_KEY: str = ""
    NEXT_PUBLIC_SUPABASE_ANON_KEY: str = ""

    # AI
    AIML_API_KEY: str = ""
    AIML_BASE_URL: str = "https://api.aimlapi.com/v1"
    AIML_MODEL: str = "gpt-4o-mini"
    LLM_PROVIDER: str = "aiml"
    LLM_MODEL: str = ""
    OPENAI_API_KEY: str = ""
    OPENAI_BASE_URL: str = ""
    OPENAI_MODEL: str = ""
    ANTHROPIC_API_KEY: str = ""
    ANTHROPIC_MODEL: str = "claude-sonnet-4-5"
    # When true and an AI provider key is configured, calendar generation uses CalendarEngine (LLM).
    # Otherwise the API returns a deterministic mock plan for demos and offline tests.
    USE_ITERRA_AI_CALENDAR: bool = False

    # Self-learning content loop (orchestrator gating + post-publish pull cadence).
    # Disabled by default in dev; enabled in prod via env. The pull delays are the
    # fixed positive post-publish windows (seconds) at which metrics are pulled and
    # the post is auto-analyzed - defaults to 1h / 24h / 72h.
    ENABLE_LEARNING_LOOP: bool = False
    LEARNING_LOOP_PULL_DELAYS: List[int] = [3600, 86400, 259200]

    # App
    ENVIRONMENT: str = "development"
    # Include 127.0.0.1 - browsers treat it as a different origin than localhost.
    ALLOWED_ORIGINS: List[str] = ["http://localhost:3000", "http://127.0.0.1:3000"]

    # Rate limiting - Redis-backed sliding window enforced per client IP per tier.
    # Limits hold across processes/replicas because the window lives in Redis
    # (REDIS_URL). Authentication routes get a stricter limit than general routes
    # so credentials cannot be brute-forced. All values are configurable via env.
    RATE_LIMIT_ENABLED: bool = True
    # General tier: applies to every route that is not an authentication route.
    RATE_LIMIT_GENERAL_MAX_REQUESTS: int = 100
    RATE_LIMIT_GENERAL_WINDOW_SECONDS: int = 60
    # Authentication tier: stricter (lower) limit for the auth path prefix below.
    RATE_LIMIT_AUTH_MAX_REQUESTS: int = 10
    RATE_LIMIT_AUTH_WINDOW_SECONDS: int = 60
    # Requests whose path starts with this prefix are limited by the auth tier.
    RATE_LIMIT_AUTH_PATH_PREFIX: str = "/api/v1/auth"
    # Public waitlist sign-ups (POST only): each one can send an email, so keep a
    # tight per-IP budget to stop the form being used to mail-bomb strangers.
    RATE_LIMIT_WAITLIST_JOIN_MAX_REQUESTS: int = 5
    RATE_LIMIT_WAITLIST_JOIN_WINDOW_SECONDS: int = 600
    RATE_LIMIT_WAITLIST_JOIN_PATH: str = "/api/v1/waitlist"

    model_config = SettingsConfigDict(
        env_file=tuple(str(p) for p in _ENV_FILES),
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    @model_validator(mode="after")
    def _fail_closed_in_staging_and_production(self) -> "Settings":
        """Fail startup with a descriptive error when security-critical configuration
        is left at insecure defaults in staging or production.

        This complements (and does not weaken) ``secret_key_must_be_changed``: that
        field validator still rejects the default ``SECRET_KEY`` in production, while
        this model validator additionally enforces a dedicated ``TOKEN_ENCRYPTION_KEY``
        and a non-empty ``ALLOWED_ORIGINS`` allowlist across staging and production.
        """
        if self.ENVIRONMENT not in _FAIL_CLOSED_ENVIRONMENTS:
            return self

        problems: List[str] = []

        if self.SECRET_KEY == _INSECURE_SECRET:
            problems.append(
                "SECRET_KEY is set to the insecure default. Generate a secure value "
                'with: python -c "import secrets; print(secrets.token_hex(32))"'
            )

        if not self.TOKEN_ENCRYPTION_KEY or not self.TOKEN_ENCRYPTION_KEY.strip():
            problems.append(
                "TOKEN_ENCRYPTION_KEY must be set to a dedicated, non-empty value so "
                "OAuth credentials at rest are not encrypted with a SECRET_KEY-derived key."
            )

        if not self.ALLOWED_ORIGINS or all(
            not str(origin).strip() for origin in self.ALLOWED_ORIGINS
        ):
            problems.append(
                "ALLOWED_ORIGINS must contain at least one approved origin; an empty "
                "CORS allowlist is not permitted while credentials are allowed."
            )

        if problems:
            joined = "\n  - ".join(problems)
            raise ValueError(
                f"Insecure configuration detected for ENVIRONMENT='{self.ENVIRONMENT}':"
                f"\n  - {joined}"
            )

        return self


settings = Settings()

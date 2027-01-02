from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent.parent
PROJECT_ROOT = BASE_DIR.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(str(PROJECT_ROOT / ".env"), str(BASE_DIR / ".env")),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "SkillBridge AI"
    app_env: str = "development"
    api_prefix: str = "/api/v1"

    secret_key: str = "skillbridge-dev-secret-change-in-production-7f9e2b4c1a8d"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 24 * 7

    database_url: str = f"sqlite:///{BASE_DIR / 'skillbridge.db'}"
    cors_origins: str = (
        "http://localhost:5173,http://127.0.0.1:5173,"
        "http://localhost:4173,http://127.0.0.1:4173,"
        "http://localhost:3000"
    )

    groq_api_key: str = ""
    groq_model: str = "llama-3.3-70b-versatile"
    youtube_api_key: str = ""
    google_books_api_key: str = ""

    max_resume_mb: int = 10

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def groq_enabled(self) -> bool:
        return bool(self.groq_api_key and self.groq_api_key.strip())

    @property
    def youtube_enabled(self) -> bool:
        return bool(self.youtube_api_key and self.youtube_api_key.strip())

    @property
    def google_books_enabled(self) -> bool:
        return bool(self.google_books_api_key and self.google_books_api_key.strip())


@lru_cache
def get_settings() -> Settings:
    return Settings()

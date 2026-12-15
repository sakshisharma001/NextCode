import os
from pathlib import Path
from dotenv import load_dotenv

ROOT_DIR = Path(__file__).resolve().parents[2]
load_dotenv(ROOT_DIR / ".env")


class Settings:
    """Application configuration loaded from environment variables."""

    def __init__(self) -> None:
        self.database_url: str = os.getenv(
            "DATABASE_URL",
            "postgresql+psycopg://postgres:postgres@localhost:5432/nextcode_db",
        )
        self.frontend_origin: str = os.getenv(
            "FRONTEND_ORIGIN",
            "http://localhost:5173",
        )
        self.judge0_url: str = os.getenv(
            "JUDGE0_URL",
            "http://127.0.0.1:2358",
        ).rstrip("/")
        self.jwt_secret: str = os.getenv(
            "JWT_SECRET",
            "nextcode-dev-secret-change-me",
        )
        self.jwt_expire_minutes: int = int(os.getenv("JWT_EXPIRE_MINUTES", "1440"))


settings = Settings()

from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker

from app.config import settings

engine = create_engine(settings.database_url, pool_pre_ping=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def check_db_connection() -> None:
    """Execute a lightweight SELECT 1 query to verify PostgreSQL connectivity."""
    with engine.connect() as conn:
        conn.execute(text("SELECT 1"))

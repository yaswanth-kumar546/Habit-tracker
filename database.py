import os
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base
from sqlalchemy.orm import sessionmaker

DATABASE_URL = os.getenv("DATABASE_URL")

if DATABASE_URL:
    if DATABASE_URL.startswith("postgres://"):
        DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql://", 1)
    engine = create_engine(DATABASE_URL)
else:
    # Fallback to SQLite
    # Use /tmp on Vercel to avoid read-only filesystem errors
    if os.environ.get("VERCEL") == "1":
        sqlite_url = "sqlite:////tmp/sql_app.db"
    else:
        sqlite_url = "sqlite:///./sql_app.db"
    
    engine = create_engine(
        sqlite_url, connect_args={"check_same_thread": False}
    )

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

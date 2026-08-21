import os
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sre_platform.database.models import Base

# Read database URL from environment variable
# Format: postgresql://user:password@host:port/dbname
DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://sre_user:sre_password@localhost:5432/sre_platform"
)

# `create_engine` establishes the actual connection pool to PostgreSQL.
# pool_pre_ping=True means SQLAlchemy will test the connection before using it.
# This prevents errors if the database restarted.
engine = create_engine(DATABASE_URL, pool_pre_ping=True)

# A "session factory". Every time our code needs to interact with PostgreSQL,
# it will create a Session object from this factory.
# autocommit=False means we manually control when changes are saved to disk.
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def init_db():
    """
    Creates all tables in PostgreSQL if they don't already exist.
    This reads the table schemas from our models.py (Base metadata).
    Safe to call on every startup — it won't drop existing tables.
    """
    Base.metadata.create_all(bind=engine)


def get_db():
    """
    A context-manager style generator that provides a database session.
    Ensures the session is always closed after use, even if an error occurs.
    Usage:
        db = next(get_db())
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

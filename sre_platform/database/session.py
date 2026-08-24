import os
from sqlalchemy import create_engine, inspect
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
    Verifies that Alembic migrations have created the incident schema.
    Schema changes are intentionally performed by `alembic upgrade head`, never
    by an application process calling create_all at startup.
    """
    required_columns = {column.name for column in Base.metadata.tables["incidents"].columns}
    existing_tables = set(inspect(engine).get_table_names())
    if "incidents" not in existing_tables:
        raise RuntimeError("Database schema is missing. Run `alembic upgrade head` before starting the platform.")
    existing_columns = {column["name"] for column in inspect(engine).get_columns("incidents")}
    if missing := required_columns - existing_columns:
        raise RuntimeError(f"Database schema is outdated ({', '.join(sorted(missing))}). Run `alembic upgrade head`.")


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

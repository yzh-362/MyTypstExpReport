from sqlalchemy import create_engine, event
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker
from config import get_settings

settings = get_settings()

# ============== Main Database (reports, users, etc.) ==============
# Create engine with SQLite-specific configuration
engine = create_engine(
    settings.database_url,
    connect_args={"check_same_thread": False} if settings.database_url.startswith("sqlite") else {},
    echo=False
)

# Enable foreign key support for SQLite
@event.listens_for(engine, "connect")
def set_sqlite_pragma(dbapi_conn, connection_record):
    if settings.database_url.startswith("sqlite"):
        cursor = dbapi_conn.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


# ============== Course Materials Database (for AI integration) ==============
# Separate database for course materials to keep it isolated
COURSE_MATERIALS_DB_URL = settings.database_url.replace(".db", "_materials.db") if settings.database_url.startswith("sqlite") else settings.database_url + "_materials"

materials_engine = create_engine(
    COURSE_MATERIALS_DB_URL,
    connect_args={"check_same_thread": False} if COURSE_MATERIALS_DB_URL.startswith("sqlite") else {},
    echo=False
)

@event.listens_for(materials_engine, "connect")
def set_materials_sqlite_pragma(dbapi_conn, connection_record):
    if COURSE_MATERIALS_DB_URL.startswith("sqlite"):
        cursor = dbapi_conn.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

MaterialsSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=materials_engine)
MaterialsBase = declarative_base()


def get_db():
    """Dependency to get main database session"""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_materials_db():
    """Dependency to get course materials database session"""
    db = MaterialsSessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db():
    """Initialize main database tables"""
    Base.metadata.create_all(bind=engine)


def init_materials_db():
    """Initialize course materials database tables"""
    MaterialsBase.metadata.create_all(bind=materials_engine)


# ============== Experiment Data Database (for research data accumulation) ==============
# Separate database for storing raw experiment data for future research
EXPERIMENT_DATA_DB_URL = settings.database_url.replace(".db", "_experiment_data.db") if settings.database_url.startswith("sqlite") else settings.database_url + "_experiment_data"

experiment_data_engine = create_engine(
    EXPERIMENT_DATA_DB_URL,
    connect_args={"check_same_thread": False} if EXPERIMENT_DATA_DB_URL.startswith("sqlite") else {},
    echo=False
)

@event.listens_for(experiment_data_engine, "connect")
def set_experiment_data_sqlite_pragma(dbapi_conn, connection_record):
    if EXPERIMENT_DATA_DB_URL.startswith("sqlite"):
        cursor = dbapi_conn.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

ExperimentDataSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=experiment_data_engine)
ExperimentDataBase = declarative_base()


def get_experiment_data_db():
    """Dependency to get experiment data database session"""
    db = ExperimentDataSessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_experiment_data_db():
    """Initialize experiment data database tables"""
    ExperimentDataBase.metadata.create_all(bind=experiment_data_engine)

import os
import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import inspect, text

from app.database import Base, engine
from app.auth import models as auth_models
from app.auth.routes import router as auth_router
from app.documents import models
from app.documents.extractor import get_ocr_status, validate_ocr_startup
from app.documents.routes import router as documents_router
from app.documents.service import UPLOAD_FOLDER


logging.basicConfig(level=logging.INFO)
app = FastAPI(title="Multi-Cloud AI Document Intelligence")

UPLOAD_FOLDER.mkdir(parents=True, exist_ok=True)


def get_cors_origins():
    origins = os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173",
    )
    return [origin.strip() for origin in origins.split(",") if origin.strip()]


app.add_middleware(
    CORSMiddleware,
    allow_origins=get_cors_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(documents_router)
app.mount("/uploads", StaticFiles(directory=str(UPLOAD_FOLDER)), name="uploads")


@app.on_event("startup")
def start_app():
    Base.metadata.create_all(bind=engine)
    add_missing_columns()
    validate_ocr_startup()


def add_missing_columns():
    inspector = inspect(engine)

    if "documents" not in inspector.get_table_names():
        return

    columns = [column["name"] for column in inspector.get_columns("documents")]

    if "analysis" not in columns:
        with engine.begin() as connection:
            connection.execute(text("ALTER TABLE documents ADD COLUMN analysis TEXT"))

    if "user_id" not in columns:
        with engine.begin() as connection:
            connection.execute(text("ALTER TABLE documents ADD COLUMN user_id INTEGER"))
            connection.execute(
                text(
                    """
                    INSERT INTO users (name, email, password_hash, created_at)
                    SELECT 'Local User', 'local@example.com', 'disabled', CURRENT_TIMESTAMP
                    WHERE NOT EXISTS (
                        SELECT 1 FROM users WHERE email = 'local@example.com'
                    )
                    """
                )
            )
            connection.execute(
                text(
                    """
                    UPDATE documents
                    SET user_id = (SELECT id FROM users WHERE email = 'local@example.com')
                    WHERE user_id IS NULL
                    """
                )
            )


@app.get("/")
def home():
    return {"message": "Multi-Cloud AI Document Intelligence API"}


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/health/ocr")
def ocr_health():
    status = get_ocr_status()

    if status["ocr_available"]:
        return {
            "ocr_available": True,
            "tesseract_path": status["tesseract_path"],
        }

    return {
        "ocr_available": False,
        "error": status["error"],
    }

from pathlib import Path
from uuid import uuid4

from fastapi import UploadFile


BACKEND_FOLDER = Path(__file__).resolve().parents[2]
UPLOAD_FOLDER = BACKEND_FOLDER / "uploads"
ALLOWED_TYPES = {
    ".pdf": "PDF",
    ".docx": "DOCX",
    ".jpg": "JPG",
    ".jpeg": "JPEG",
    ".png": "PNG",
}


def get_file_type(filename: str):
    file_end = Path(filename).suffix.lower()

    if file_end not in ALLOWED_TYPES:
        raise ValueError("Only PDF, DOCX, JPG, JPEG, and PNG files are allowed")

    return file_end, ALLOWED_TYPES[file_end]


async def save_document(file: UploadFile):
    if not file.filename:
        raise ValueError("File name is missing")

    file_data = await file.read()

    if not file_data:
        raise ValueError("Uploaded file is empty")

    return save_file_bytes(file.filename, file_data)


def save_file_bytes(filename: str, file_data: bytes):
    if not file_data:
        raise ValueError("Uploaded file is empty")

    _, file_type = get_file_type(filename)
    UPLOAD_FOLDER.mkdir(parents=True, exist_ok=True)

    safe_name = Path(filename).name
    saved_name = f"{uuid4().hex}_{safe_name}"
    saved_path = UPLOAD_FOLDER / saved_name

    with open(saved_path, "wb") as new_file:
        new_file.write(file_data)

    return {
        "file_name": safe_name,
        "file_type": file_type,
        "saved_path": str(saved_path),
        "status": "uploaded",
    }

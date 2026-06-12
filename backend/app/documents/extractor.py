import os
import logging
from io import BytesIO
from pathlib import Path

import fitz
import pytesseract
from docx import Document
from dotenv import load_dotenv
from fastapi import UploadFile
from PIL import Image, UnidentifiedImageError

from app.documents.service import get_file_type


BACKEND_FOLDER = Path(__file__).resolve().parents[2]
load_dotenv(BACKEND_FOLDER / ".env")
MIN_PDF_TEXT_LENGTH = 30
OCR_UNAVAILABLE_MESSAGE = "OCR is unavailable. Please install/configure Tesseract OCR."
logger = logging.getLogger(__name__)


def configure_tesseract():
    tesseract_cmd = os.getenv("TESSERACT_CMD")

    if tesseract_cmd:
        tesseract_cmd = tesseract_cmd.strip().strip('"').strip("'")
        pytesseract.pytesseract.tesseract_cmd = tesseract_cmd

    return tesseract_cmd


def get_ocr_status():
    tesseract_cmd = configure_tesseract()

    if not tesseract_cmd:
        return {
            "ocr_available": False,
            "tesseract_path": None,
            "error": "TESSERACT_CMD is not set",
        }

    tesseract_path = Path(tesseract_cmd)

    if not tesseract_path.exists() or not tesseract_path.is_file():
        return {
            "ocr_available": False,
            "tesseract_path": tesseract_cmd,
            "error": f"Tesseract executable was not found at {tesseract_cmd}",
        }

    try:
        pytesseract.get_tesseract_version()
    except Exception as error:
        return {
            "ocr_available": False,
            "tesseract_path": tesseract_cmd,
            "error": str(error),
        }

    return {
        "ocr_available": True,
        "tesseract_path": tesseract_cmd,
    }


def validate_ocr_startup():
    status = get_ocr_status()

    if status["ocr_available"]:
        logger.info("Tesseract OCR available")
    else:
        logger.warning("Tesseract OCR not found: %s", status.get("error"))

    return status


configure_tesseract()


def run_ocr(image):
    status = get_ocr_status()

    if not status["ocr_available"]:
        logger.error("OCR failure reason: %s", status.get("error"))
        raise RuntimeError(OCR_UNAVAILABLE_MESSAGE)

    try:
        logger.info("OCR started")
        text = pytesseract.image_to_string(image).strip()
        logger.info("OCR completed")
        return text
    except pytesseract.TesseractNotFoundError:
        logger.exception("OCR failure reason: Tesseract was not found")
        raise RuntimeError(OCR_UNAVAILABLE_MESSAGE)
    except Exception as error:
        logger.exception("OCR failure reason: %s", error)
        raise RuntimeError(f"OCR failed: {error}")


def extract_pdf_text(file_data: bytes):
    pdf_file = fitz.open(stream=file_data, filetype="pdf")
    pages = []

    try:
        for page in pdf_file:
            pages.append(page.get_text())

        text = "\n".join(pages).strip()

        if len(text) >= MIN_PDF_TEXT_LENGTH:
            return text

        ocr_pages = []

        for page in pdf_file:
            pixmap = page.get_pixmap(matrix=fitz.Matrix(2, 2))
            image = Image.open(BytesIO(pixmap.tobytes("png")))
            logger.info("OCR started for scanned PDF page")
            page_text = run_ocr(image)

            if page_text:
                ocr_pages.append(page_text)

        return "\n".join(ocr_pages).strip()
    finally:
        pdf_file.close()


def extract_docx_text(file_data: bytes):
    docx_file = Document(BytesIO(file_data))
    lines = []

    for paragraph in docx_file.paragraphs:
        if paragraph.text.strip():
            lines.append(paragraph.text)

    return "\n".join(lines).strip()


def extract_image_text(file_data: bytes):
    logger.info("Image received for OCR extraction")

    try:
        image = Image.open(BytesIO(file_data))
        image.load()
    except UnidentifiedImageError:
        raise ValueError("The uploaded image file is not valid")
    except OSError:
        raise ValueError("The uploaded image file could not be read")

    return run_ocr(image)


async def extract_text_from_file(file: UploadFile):
    if not file.filename:
        raise ValueError("File name is missing")

    file_data = await file.read()

    if not file_data:
        raise ValueError("Uploaded file is empty")

    return extract_text_from_bytes(file.filename, file_data)


def extract_text_from_bytes(filename: str, file_data: bytes):
    file_end, file_type = get_file_type(filename)

    if file_end == ".pdf":
        text = extract_pdf_text(file_data)
    elif file_end == ".docx":
        text = extract_docx_text(file_data)
    else:
        text = extract_image_text(file_data)

    return {
        "filename": Path(filename).name,
        "file_type": file_type,
        "extracted_text": text,
    }

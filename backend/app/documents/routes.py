import json
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.ai.analyzer import generate_analysis
from app.ai.rag import ask_document_question, delete_document_chunks, search_document_chunks
from app.ai.summarizer import generate_summary
from app.auth.models import User
from app.auth.routes import get_current_user
from app.database import get_db
from app.documents.extractor import extract_text_from_bytes, extract_text_from_file
from app.documents.models import Document
from app.documents.service import save_document, save_file_bytes


router = APIRouter(prefix="/documents", tags=["documents"])


class QuestionRequest(BaseModel):
    question: str


class SearchRequest(BaseModel):
    query: str


def show_document(document: Document):
    summary = {}
    analysis = {}

    if document.summary:
        summary = json.loads(document.summary)

    if document.analysis:
        analysis = json.loads(document.analysis)

    return {
        "id": document.id,
        "user_id": document.user_id,
        "file_name": document.file_name,
        "file_type": document.file_type,
        "file_path": document.file_path,
        "extracted_text": document.extracted_text,
        "summary": summary,
        "analysis": analysis,
        "status": document.status,
        "created_at": document.created_at,
    }


def get_user_document(document_id: int, user: User, db: Session):
    document = (
        db.query(Document)
        .filter(Document.id == document_id, Document.user_id == user.id)
        .first()
    )

    if not document:
        raise HTTPException(status_code=404, detail="Document not found")

    return document


def make_snippet(text: str, query: str, max_length: int = 420):
    clean_text = " ".join(text.split())

    if len(clean_text) <= max_length:
        return clean_text

    query_words = [
        word.lower().strip(".,:;!?")
        for word in query.split()
        if len(word.strip(".,:;!?")) >= 3
    ]
    lower_text = clean_text.lower()
    match_index = -1

    for word in query_words:
        match_index = lower_text.find(word)

        if match_index >= 0:
            break

    if match_index < 0:
        return clean_text[:max_length].strip() + "..."

    start = max(0, match_index - 140)
    end = min(len(clean_text), start + max_length)
    snippet = clean_text[start:end].strip()

    if start > 0:
        snippet = "..." + snippet

    if end < len(clean_text):
        snippet = snippet + "..."

    return snippet


def simple_text_search(documents, query: str):
    query_words = [
        word.lower().strip(".,:;!?")
        for word in query.split()
        if len(word.strip(".,:;!?")) >= 3
    ]
    results = []

    if not query_words:
        return results

    for document in documents:
        text = document.extracted_text or ""
        lower_text = text.lower()
        matched_words = [word for word in query_words if word in lower_text]

        if not matched_words:
            continue

        score = round(len(matched_words) / len(query_words), 2)
        results.append(
            {
                "document_id": document.id,
                "filename": document.file_name,
                "snippet": make_snippet(text, query),
                "score": score,
            }
        )

    results.sort(key=lambda item: item["score"], reverse=True)
    return results


@router.post("/upload")
async def upload_document(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
):
    try:
        return await save_document(file)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
    except OSError:
        raise HTTPException(status_code=500, detail="Could not save the file")


@router.post("/extract")
async def extract_document(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
):
    try:
        return await extract_text_from_file(file)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
    except RuntimeError as error:
        raise HTTPException(status_code=500, detail=str(error))
    except Exception as error:
        raise HTTPException(status_code=500, detail=str(error))


@router.post("/summarize")
async def summarize_document(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        if not file.filename:
            raise ValueError("File name is missing")

        file_data = await file.read()
        saved_file = save_file_bytes(file.filename, file_data)
        document_text = extract_text_from_bytes(file.filename, file_data)
        summary = generate_summary(document_text["extracted_text"])

        new_document = Document(
            user_id=current_user.id,
            file_name=saved_file["file_name"],
            file_type=saved_file["file_type"],
            file_path=saved_file["saved_path"],
            extracted_text=document_text["extracted_text"],
            summary=json.dumps(summary),
            status="completed",
        )

        db.add(new_document)
        db.commit()
        db.refresh(new_document)

        return {
            "document_id": new_document.id,
            "filename": new_document.file_name,
            "file_type": new_document.file_type,
            "summary": summary,
        }
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
    except RuntimeError as error:
        raise HTTPException(status_code=500, detail=str(error))
    except Exception as error:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(error))


@router.get("")
def get_documents(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    documents = (
        db.query(Document)
        .filter(Document.user_id == current_user.id)
        .order_by(Document.id.desc())
        .all()
    )
    return [show_document(document) for document in documents]


@router.post("/search")
def search_documents(
    request: SearchRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not request.query.strip():
        raise HTTPException(status_code=400, detail="Search query is required")

    documents = (
        db.query(Document)
        .filter(Document.user_id == current_user.id)
        .order_by(Document.id.desc())
        .all()
    )
    results = []

    try:
        for document in documents:
            if not document.extracted_text:
                continue

            matches = search_document_chunks(
                document.id,
                document.extracted_text,
                request.query,
            )

            for match in matches:
                results.append(
                    {
                        "document_id": document.id,
                        "filename": document.file_name,
                        "snippet": make_snippet(match["chunk"], request.query),
                        "score": match["relevance"],
                    }
                )

        if not results:
            results = simple_text_search(documents, request.query)

        results.sort(key=lambda item: item["score"], reverse=True)
        return {"query": request.query, "results": results[:8]}
    except Exception:
        results = simple_text_search(documents, request.query)
        return {"query": request.query, "results": results[:8]}


@router.get("/{document_id}")
def get_document(
    document_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    document = get_user_document(document_id, current_user, db)
    return show_document(document)


@router.post("/{document_id}/analysis")
def analyze_document(
    document_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    document = get_user_document(document_id, current_user, db)

    if not document.extracted_text:
        raise HTTPException(status_code=400, detail="Document has no extracted text")

    try:
        analysis = generate_analysis(document.extracted_text)
        document.analysis = json.dumps(analysis)
        db.commit()
        db.refresh(document)

        return {"document_id": document.id, "analysis": analysis}
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
    except RuntimeError as error:
        raise HTTPException(status_code=500, detail=str(error))
    except Exception as error:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(error))


@router.get("/{document_id}/analysis")
def get_document_analysis(
    document_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    document = get_user_document(document_id, current_user, db)

    if not document.analysis:
        return {"document_id": document.id, "analysis": None}

    return {"document_id": document.id, "analysis": json.loads(document.analysis)}


@router.delete("/{document_id}")
def delete_document(
    document_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    document = get_user_document(document_id, current_user, db)

    try:
        file_path = Path(document.file_path)

        if file_path.exists() and file_path.is_file():
            file_path.unlink()

        delete_document_chunks(document.id)
        db.delete(document)
        db.commit()

        return {"message": "Document deleted successfully", "document_id": document_id}
    except Exception as error:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(error))


@router.post("/{document_id}/query")
def query_document(
    document_id: int,
    request: QuestionRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    document = get_user_document(document_id, current_user, db)

    if not document.extracted_text:
        raise HTTPException(status_code=400, detail="Document has no extracted text")

    try:
        result = ask_document_question(
            document.id,
            document.extracted_text,
            request.question,
        )

        return {
            "document_id": document.id,
            "question": request.question,
            "answer": result["answer"],
            "relevant_context": result["relevant_context"],
            "matched_chunks_count": result["matched_chunks_count"],
        }
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
    except Exception as error:
        raise HTTPException(status_code=500, detail=str(error))

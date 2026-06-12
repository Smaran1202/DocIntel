# Multi-Cloud AI Document Intelligence

FastAPI + React document intelligence app with upload, extraction, OCR, Gemini summaries, structured analysis, PostgreSQL storage, ChromaDB retrieval, RAG chat, and PDF preview.

## Features

- Upload PDF, DOCX, JPG, JPEG, and PNG files.
- Extract text from PDF/DOCX files.
- Run OCR for images and scanned PDFs with Tesseract.
- Generate Gemini summaries and structured analysis.
- Store documents, extracted text, summaries, and analysis in PostgreSQL.
- Ask document questions using ChromaDB retrieval + Gemini.
- Preview uploaded PDFs in the React dashboard.
- Register, login, and keep each user's documents private with JWT authentication.

## Backend Setup

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r ..\requirements.txt
```

Create the PostgreSQL database before starting the backend:

```sql
CREATE DATABASE document_ai;
```

Create `backend/.env` from `backend/.env.example` and set real values:

```env
GEMINI_API_KEY=your_key
DATABASE_URL=postgresql+psycopg://postgres:your_password@localhost:5432/document_ai
JWT_SECRET_KEY=change_this_to_a_long_random_secret
CHROMA_DB_PATH=C:\Users\your_name\AppData\Local\Temp\multi_cloud_ai_chroma
TESSERACT_CMD=C:\Program Files\Tesseract-OCR\tesseract.exe
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

Install Tesseract OCR on Windows from:

```text
https://github.com/UB-Mannheim/tesseract/wiki
```

The default path is usually:

```text
C:\Program Files\Tesseract-OCR\tesseract.exe
```

Run the backend:

```powershell
uvicorn app.main:app --reload
```

## Frontend Setup

```powershell
cd frontend
npm.cmd install
```

Create `frontend/.env` from `frontend/.env.example`:

```env
VITE_API_BASE_URL=http://127.0.0.1:8000
```

Run the frontend:

```powershell
npm.cmd run dev
```

Open:

```text
http://127.0.0.1:5173
```

## Main API Routes

```text
GET    /health
POST   /auth/register
POST   /auth/login
GET    /auth/me
GET    /documents
GET    /documents/{document_id}
POST   /documents/summarize
POST   /documents/{document_id}/analysis
GET    /documents/{document_id}/analysis
POST   /documents/{document_id}/query
DELETE /documents/{document_id}
```

## Quick Test Flow

1. Start PostgreSQL.
2. Start the backend.
3. Start the frontend.
4. Register a user from the login screen.
5. Upload a PDF or DOCX from the dashboard.
6. Open the saved document.
7. Click `Run analysis`.
8. Open `AI Chat` and ask a question about the document.
9. Delete the document to verify file/database cleanup.
10. Logout, register a second user, and confirm the first user's documents are not visible.

## Notes

- PostgreSQL must be running and the `document_ai` database must exist.
- Tesseract must be installed separately for OCR.
- Uploaded files are served from `/uploads` and ignored by git.
- ChromaDB data should be stored outside synced folders like OneDrive when possible.
- Keep real secrets in `backend/.env` and `frontend/.env`; do not commit them.
- For deployment, update `CORS_ORIGINS` and `VITE_API_BASE_URL` to your production URLs.
- Use a strong `JWT_SECRET_KEY` in production. Changing it will log out existing users.

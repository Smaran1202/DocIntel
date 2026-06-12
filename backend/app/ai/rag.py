import os
from pathlib import Path

from dotenv import load_dotenv
from google import genai
from google.genai import types


BACKEND_FOLDER = Path(__file__).resolve().parents[2]
load_dotenv(BACKEND_FOLDER / ".env")
CHROMA_FOLDER = Path(os.getenv("CHROMA_DB_PATH", BACKEND_FOLDER / "vector_db"))
MAX_CONTEXT_LENGTH = 800
CHUNK_SIZE = 500
CHUNK_OVERLAP = 100
TOP_CHUNKS = 5


def get_client():
    api_key = os.getenv("GEMINI_API_KEY")

    if not api_key:
        raise ValueError("GEMINI_API_KEY is missing")

    return genai.Client(
        api_key=api_key,
        http_options=types.HttpOptions(client_args={"trust_env": False}),
    )


def chunk_text(text, chunk_size=CHUNK_SIZE, overlap=CHUNK_OVERLAP):
    clean_text = " ".join(text.split())
    chunks = []
    start = 0

    while start < len(clean_text):
        end = start + chunk_size
        chunk = clean_text[start:end]

        if chunk.strip():
            chunks.append(chunk)

        start = end - overlap

        if start <= 0:
            start = end

    return chunks


def get_embedding(text, task_type):
    client = get_client()
    model_name = os.getenv("GEMINI_EMBEDDING_MODEL", "gemini-embedding-001")

    response = client.models.embed_content(
        model=model_name,
        contents=text,
        config=types.EmbedContentConfig(task_type=task_type),
    )

    return response.embeddings[0].values


def get_chroma_client():
    import chromadb

    return chromadb.PersistentClient(path=str(CHROMA_FOLDER))


def get_collection(document_id):
    chroma_client = get_chroma_client()
    return chroma_client.get_or_create_collection(name=f"document_{document_id}")


def delete_document_chunks(document_id):
    try:
        chroma_client = get_chroma_client()
        chroma_client.delete_collection(name=f"document_{document_id}")
    except Exception:
        pass


def save_chunks(document_id, text):
    delete_document_chunks(document_id)
    chunks = chunk_text(text)

    if not chunks:
        raise ValueError("Document has no text chunks")

    ids = []
    embeddings = []
    metadatas = []

    for index, chunk in enumerate(chunks):
        ids.append(f"chunk_{index}")
        embeddings.append(get_embedding(chunk, "RETRIEVAL_DOCUMENT"))
        metadatas.append({"document_id": document_id, "chunk_number": index})

    collection = get_collection(document_id)
    collection.upsert(
        ids=ids,
        documents=chunks,
        embeddings=embeddings,
        metadatas=metadatas,
    )

    return chunks


def get_relevant_chunks(document_id, question):
    collection = get_collection(document_id)
    question_embedding = get_embedding(question, "RETRIEVAL_QUERY")
    total_chunks = collection.count()

    if total_chunks == 0:
        return []

    results = collection.query(
        query_embeddings=[question_embedding],
        n_results=min(TOP_CHUNKS, total_chunks),
    )

    documents = results.get("documents", [[]])

    if not documents:
        return []

    return documents[0]


def get_question_keywords(question):
    words = []
    lower_question = question.lower()
    simple_words = lower_question.replace("?", " ").replace(",", " ").split()

    for word in simple_words:
        clean_word = word.strip(" .:-_/")

        if len(clean_word) >= 4:
            words.append(clean_word)

    important_terms = [
        "kubernetes",
        "deployment",
        "failed",
        "failure",
        "crashloopbackoff",
        "database connection timeout",
        "namespace",
        "pod",
        "aws",
        "security",
        "s3",
        "iam",
        "mfa",
        "ssh",
    ]

    for term in important_terms:
        if term in lower_question:
            words.append(term)

    if "fail" in lower_question:
        words.extend(["failed", "failure", "crashloopbackoff"])

    if "deploy" in lower_question:
        words.extend(
            [
                "kubernetes",
                "deployment",
                "namespace",
                "pod",
                "crashloopbackoff",
                "database connection timeout",
            ]
        )

    if "aws" in lower_question or "security" in lower_question:
        words.extend(["aws", "security", "s3", "iam", "mfa", "ssh"])

    return list(dict.fromkeys(words))


def keyword_fallback_chunks(text, question):
    keywords = get_question_keywords(question)
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    matches = []

    if not lines:
        return []

    for index, line in enumerate(lines):
        lower_line = line.lower()

        if any(keyword in lower_line for keyword in keywords):
            start = max(0, index - 3)
            end = min(len(lines), index + 4)
            chunk = " ".join(lines[start:end])

            if chunk not in matches:
                matches.append(chunk)

    return matches[:TOP_CHUNKS]


def add_keyword_fallback(chunks, text, question):
    fallback_chunks = keyword_fallback_chunks(text, question)
    combined_chunks = list(chunks)

    for chunk in fallback_chunks:
        lower_chunk = chunk.lower()
        already_added = any(
            lower_chunk in existing.lower() or existing.lower() in lower_chunk
            for existing in combined_chunks
        )

        if not already_added:
            combined_chunks.append(chunk)

    return combined_chunks[:TOP_CHUNKS]


def shorten_context(chunks):
    short_chunks = []

    for chunk in chunks[:TOP_CHUNKS]:
        clean_chunk = " ".join(chunk.split())

        if len(clean_chunk) > MAX_CONTEXT_LENGTH:
            clean_chunk = clean_chunk[:MAX_CONTEXT_LENGTH].strip() + "..."

        short_chunks.append(clean_chunk)

    return short_chunks


def search_document_chunks(document_id, text, question):
    save_chunks(document_id, text)

    collection = get_collection(document_id)
    question_embedding = get_embedding(question, "RETRIEVAL_QUERY")
    total_chunks = collection.count()

    if total_chunks == 0:
        return []

    results = collection.query(
        query_embeddings=[question_embedding],
        n_results=min(TOP_CHUNKS, total_chunks),
        include=["documents", "distances", "metadatas"],
    )

    documents = results.get("documents", [[]])[0]
    distances = results.get("distances", [[]])[0]
    matches = []

    for index, chunk in enumerate(documents):
        distance = distances[index] if index < len(distances) else 0
        relevance = round(1 / (1 + distance), 3)
        matches.append({"chunk": chunk, "relevance": relevance})

    return matches


def generate_answer(question, chunks):
    if not chunks:
        raise ValueError("No relevant document context found")

    client = get_client()
    model_name = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
    short_chunks = shorten_context(chunks)
    context = "\n\n".join(short_chunks)

    prompt = f"""
You are an expert AI document analyst.

Use the provided document context to answer the user's question.

Rules:
- Do not copy the context line by line.
- Explain the meaning of the information.
- Summarize findings clearly.
- Use bullet points for multiple findings.
- For security, cloud, billing, or incident logs, explain impact and recommendations.
- For AWS security questions, explain what issue was found, why it is risky, and what should be done.
- For Kubernetes deployment questions, identify the deployment, namespace, pod, failure reason, and operational impact when available.
- If the answer is not found in the context, say "The document does not mention this information."
- Keep the answer professional, clear, and concise.
- Keep each bullet short, usually one or two sentences.

Context:
{context}

Question:
{question}

Return a helpful analytical answer.
"""

    try:
        response = client.models.generate_content(
            model=model_name,
            contents=prompt,
        )
    except Exception as error:
        raise RuntimeError(f"Gemini API error: {error}")

    if not response.text:
        raise RuntimeError("Gemini did not return an answer")

    return response.text


def ask_document_question(document_id, text, question):
    if not question.strip():
        raise ValueError("Question is required")

    save_chunks(document_id, text)
    chunks = get_relevant_chunks(document_id, question)
    chunks = add_keyword_fallback(chunks, text, question)
    answer = generate_answer(question, chunks)

    return {
        "answer": answer,
        "relevant_context": shorten_context(chunks),
        "matched_chunks_count": len(chunks),
    }

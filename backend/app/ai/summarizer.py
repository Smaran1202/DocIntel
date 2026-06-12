import json
import os
from pathlib import Path

from dotenv import load_dotenv
from google import genai
from google.genai import types


BACKEND_FOLDER = Path(__file__).resolve().parents[2]
load_dotenv(BACKEND_FOLDER / ".env")


def generate_summary(text):
    api_key = os.getenv("GEMINI_API_KEY")

    if not api_key:
        raise ValueError("GEMINI_API_KEY is missing")

    if not text.strip():
        raise ValueError("There is no text to summarize")

    prompt = f"""
Read this document text and return only valid JSON.

Use this exact JSON format:
{{
  "short_summary": "one short paragraph",
  "key_points": ["point 1", "point 2"],
  "important_dates": ["date 1", "date 2"],
  "important_names": ["name 1", "name 2"]
}}

Document text:
{text}
"""

    client = genai.Client(
        api_key=api_key,
        http_options=types.HttpOptions(client_args={"trust_env": False}),
    )
    model_name = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")

    try:
        response = client.models.generate_content(
            model=model_name,
            contents=prompt,
            config=types.GenerateContentConfig(response_mime_type="application/json"),
        )
    except Exception as error:
        raise RuntimeError(f"Gemini API error: {error}")

    if not response.text:
        raise RuntimeError("Gemini did not return a summary")

    try:
        summary = json.loads(response.text)
    except json.JSONDecodeError:
        raise RuntimeError("Gemini returned an invalid response")

    return {
        "short_summary": summary.get("short_summary", ""),
        "key_points": summary.get("key_points", []),
        "important_dates": summary.get("important_dates", []),
        "important_names": summary.get("important_names", []),
    }

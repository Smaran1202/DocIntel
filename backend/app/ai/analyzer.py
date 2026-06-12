import json
import os
from pathlib import Path

from dotenv import load_dotenv
from google import genai
from google.genai import types


BACKEND_FOLDER = Path(__file__).resolve().parents[2]
load_dotenv(BACKEND_FOLDER / ".env")


def generate_analysis(text):
    api_key = os.getenv("GEMINI_API_KEY")

    if not api_key:
        raise ValueError("GEMINI_API_KEY is missing")

    if not text.strip():
        raise ValueError("There is no text to analyze")

    prompt = f"""
Analyze this document and return only valid JSON.

Use this exact JSON format:
{{
  "document_type": "",
  "summary": "",
  "important_dates": [],
  "important_names": [],
  "key_points": [],
  "recommendations": [],
  "entities": {{
    "organizations": [],
    "people": [],
    "services": []
  }},
  "risk_flags": [
    {{
      "severity": "",
      "type": "",
      "description": ""
    }}
  ]
}}

Rules:
- Keep the summary short and useful.
- Include risks only when the document actually mentions a risk.
- Risk severity should be Low, Medium, High, or Critical.
- Recommendations should be practical actions based on the document.
- Entities should group organizations, people, and technical services mentioned in the document.
- Do not invent dates, names, or risks.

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
        raise RuntimeError("Gemini did not return an analysis")

    try:
        analysis = json.loads(response.text)
    except json.JSONDecodeError:
        raise RuntimeError("Gemini returned an invalid analysis")

    return {
        "document_type": analysis.get("document_type", ""),
        "summary": analysis.get("summary", ""),
        "important_dates": analysis.get("important_dates", []),
        "important_names": analysis.get("important_names", []),
        "key_points": analysis.get("key_points", []),
        "recommendations": analysis.get("recommendations", []),
        "entities": analysis.get(
            "entities",
            {"organizations": [], "people": [], "services": []},
        ),
        "risk_flags": analysis.get("risk_flags", []),
    }

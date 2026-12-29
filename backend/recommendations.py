"""AI-based personalized learning recommendations using Groq."""

import json
import os
import re
from pathlib import Path

from dotenv import load_dotenv

try:
    from groq import Groq
except ImportError:
    Groq = None

try:
    # Imports work when FastAPI is started from the backend directory.
    from models import RecommendationResponse
    from database import save_recommendations
except ImportError:
    # Imports work when backend is imported as a Python package.
    from .models import RecommendationResponse
    from .database import save_recommendations


ROOT_DIR = Path(__file__).resolve().parent.parent
load_dotenv(ROOT_DIR / ".env")


def _parse_json_response(content: str) -> dict:
    """Parse strict JSON or a JSON code block returned by the model."""
    content = content.strip()

    # First try the complete response.
    try:
        parsed = json.loads(content)
        if isinstance(parsed, dict):
            return parsed
    except json.JSONDecodeError:
        pass

    # Groq models may surround JSON with a code fence.
    fenced = re.search(r"```(?:json)?\s*(.*?)\s*```", content, re.DOTALL | re.IGNORECASE)
    if fenced:
        parsed = json.loads(fenced.group(1))
        if isinstance(parsed, dict):
            return parsed

    # Last resort: find the JSON object in prose.
    object_match = re.search(r"\{.*\}", content, re.DOTALL)
    if object_match:
        parsed = json.loads(object_match.group(0))
        if isinstance(parsed, dict):
            return parsed

    raise ValueError("The Groq response did not contain valid JSON")


def generate_recommendations(
    missing_skills: list[str],
    job_role: str,
) -> RecommendationResponse:
    """
    Generate one recommendation per missing skill.

    Failures return an empty RecommendationResponse instead of crashing FastAPI.
    """
    cleaned_skills = []
    for skill in missing_skills or []:
        if isinstance(skill, str):
            skill = skill.strip()
            if skill and skill not in cleaned_skills:
                cleaned_skills.append(skill)

    if not cleaned_skills:
        return RecommendationResponse(recommendations=[])

    job_role = job_role.strip()
    if not job_role:
        return RecommendationResponse(recommendations=[])

    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        return RecommendationResponse(recommendations=[])

    if Groq is None:
        return RecommendationResponse(recommendations=[])

    model = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile").strip()
    if not model:
        model = "llama-3.3-70b-versatile"

    prompt = (
        "Create a personalized learning plan in JSON format.\n"
        f"Job role: {job_role}\n"
        f"Missing skills: {json.dumps(cleaned_skills, ensure_ascii=False)}\n\n"
        "Requirements:\n"
        "1. Return exactly one recommendation for every missing skill.\n"
        "2. Use only the JSON object format:\n"
        '{"recommendations":[{"skill":"Skill Name","priority":"High|Medium|Low",'
        '"topics":["topic 1","topic 2","topic 3"],'
        '"project":"A practical mini-project"}]}\n'
        "3. Every skill must have at least three learning topics.\n"
        "4. Assign High, Medium, or Low priority.\n"
        "5. Do not include explanations, markdown, or text outside the JSON object."
    )

    try:
        client = Groq(api_key=api_key)
        completion = client.chat.completions.create(
            model=model,
            messages=[
                {
                    "role": "system",
                    "content": "You generate accurate, structured learning recommendations.",
                },
                {"role": "user", "content": prompt},
            ],
            temperature=0.2,
            response_format={"type": "json_object"},
        )
        content = completion.choices[0].message.content
        if not content:
            return RecommendationResponse(recommendations=[])

        parsed = _parse_json_response(content)
        response = RecommendationResponse.model_validate(parsed)

        # Reject incomplete model output instead of silently returning partial plans.
        returned_skills = {item.skill.strip().lower() for item in response.recommendations}
        requested_skills = {skill.lower() for skill in cleaned_skills}
        if returned_skills != requested_skills:
            return RecommendationResponse(recommendations=[])

        try:
            save_recommendations(job_role, cleaned_skills, response)
        except RuntimeError:
            # Database problems should not prevent the API response from being returned.
            pass

        return response

    except (json.JSONDecodeError, ValueError, KeyError, IndexError, AttributeError):
        return RecommendationResponse(recommendations=[])
    except Exception:
        # Covers Groq SDK/API exceptions without exposing keys or application details.
        return RecommendationResponse(recommendations=[])

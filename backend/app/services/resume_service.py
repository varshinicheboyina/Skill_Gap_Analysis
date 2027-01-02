from __future__ import annotations

import re
from typing import Any, Dict, List, Tuple

import fitz  # PyMuPDF

from app.data.seed_data import SKILL_TAXONOMY
from app.services.ai_service import groq_chat, safe_json_loads


def normalize_skill_name(name: str) -> str:
    cleaned = re.sub(r"\s+", " ", name.strip().lower())
    return cleaned


def _build_alias_index() -> Dict[str, Tuple[str, str]]:
    idx: Dict[str, Tuple[str, str]] = {}
    for entry in SKILL_TAXONOMY:
        canon = str(entry["name"])
        cat = str(entry["category"])
        idx[normalize_skill_name(canon)] = (canon, cat)
        for alias in entry.get("aliases", []):  # type: ignore[union-attr]
            idx[normalize_skill_name(str(alias))] = (canon, cat)
    return idx


ALIAS_INDEX = _build_alias_index()


def canonicalize_skill(name: str, fallback_category: str = "General") -> Tuple[str, str]:
    norm = normalize_skill_name(name)
    if norm in ALIAS_INDEX:
        return ALIAS_INDEX[norm]
    return (name.strip(), fallback_category)


def parse_pdf_bytes(pdf_bytes: bytes) -> Dict[str, Any]:
    try:
        doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    except Exception as exc:
        raise ValueError("Unable to read PDF file. Please upload a valid, non-corrupted PDF resume.") from exc

    if doc.needs_pass:
        doc.close()
        raise ValueError("This PDF is password-protected. Please upload an unlocked resume PDF.")

    pages_text: List[str] = []
    for page in doc:
        pages_text.append(page.get_text("text"))
    page_count = len(doc)
    doc.close()

    full_text = "\n".join(pages_text).strip()
    word_count = len(re.findall(r"\b\w+\b", full_text))
    if word_count < 8:
        raise ValueError(
            "Little or no selectable text was found in this PDF. If it is a scanned image, please export a text-based PDF."
        )

    return {
        "text": full_text,
        "page_count": page_count,
        "word_count": word_count,
        "text_preview": full_text[:1200],
    }


def _infer_proficiency_from_context(text_lower: str, term: str) -> int:
    """Conservative, explainable proficiency inference based on explicit textual cues."""
    pattern = re.compile(rf".{{0,45}}\b{re.escape(term)}\b.{{0,45}}", re.IGNORECASE)
    snippets = " ".join(m.group(0) for m in pattern.finditer(text_lower))
    occurrences = len(re.findall(rf"(?<![a-z0-9]){re.escape(term)}(?![a-z0-9])", text_lower))

    if any(k in snippets for k in ["expert", "architect", "principal", "5+ years", "4+ years", "led "]):
        return 4
    if any(k in snippets for k in ["senior", "advanced", "proficient", "3+ years", "production", "deployed", "built"]):
        return 3
    if any(k in snippets for k in ["familiar", "basic", "beginner", "coursework", "exposure", "learning"]):
        return 2
    if occurrences >= 4:
        return 3
    return 2


def extract_skills_deterministic(text: str) -> List[Dict[str, Any]]:
    text_lower = text.lower()
    found: Dict[str, Dict[str, Any]] = {}

    for entry in SKILL_TAXONOMY:
        canon = str(entry["name"])
        category = str(entry["category"])
        aliases: List[str] = list(entry.get("aliases", []))  # type: ignore[arg-type]
        matched_alias = None
        for alias in aliases:
            esc = re.escape(alias.lower())
            # Use non-alphanumeric boundary checks so C++, C#, Node.js, CI/CD match reliably
            regex = rf"(?<![a-z0-9]){esc}(?![a-z0-9])"
            if re.search(regex, text_lower):
                matched_alias = alias.lower()
                break
        if matched_alias:
            key = normalize_skill_name(canon)
            if key not in found:
                prof = _infer_proficiency_from_context(text_lower, matched_alias)
                found[key] = {
                    "name": canon,
                    "category": category,
                    "proficiency": prof,
                    "evidence": f"Detected keyword '{matched_alias}' in resume text (editable baseline: {prof}/5).",
                }

    return sorted(found.values(), key=lambda x: (x["category"], x["name"]))


def build_resume_suggestions(text: str, skills: List[Dict[str, Any]], word_count: int) -> List[Dict[str, str]]:
    suggestions: List[Dict[str, str]] = []
    lower = text.lower()

    metrics_found = len(re.findall(r"\b\d+%|\$\d+|\₹\d+|\b\d+x\b|\b\d+\s*(users|ms|requests|hours|days)\b", lower))
    if metrics_found < 2:
        suggestions.append({
            "priority": "high",
            "title": "Add quantified impact metrics",
            "detail": "Include measurable outcomes (e.g., 'reduced API latency by 35%' or 'served 2,000+ monthly active users') to make achievements credible to recruiters.",
        })

    if "github.com" not in lower and "portfolio" not in lower and "linkedin.com" not in lower:
        suggestions.append({
            "priority": "medium",
            "title": "Include portfolio and profile links",
            "detail": "Add clickable GitHub, LinkedIn, or live project links in your header so hiring managers can verify your technical work.",
        })

    if not any(h in lower for h in ["projects", "experience", "work history", "internships"]):
        suggestions.append({
            "priority": "high",
            "title": "Add clear Experience & Projects sections",
            "detail": "Structure your resume with labeled headings (Experience, Projects, Technical Skills, Education) for better ATS and human scanability.",
        })

    categories = {s["category"] for s in skills}
    if "Tools & Practices" not in categories:
        suggestions.append({
            "priority": "medium",
            "title": "Highlight engineering practices",
            "detail": "Mention version control (Git), automated testing (pytest/Jest), and agile collaboration where applicable to strengthen role alignment.",
        })

    if "Cloud & DevOps" not in categories and len(skills) >= 3:
        suggestions.append({
            "priority": "low",
            "title": "Consider adding deployment experience",
            "detail": "Many technical roles value basic Docker, CI/CD, or cloud platform exposure alongside core coding skills.",
        })

    if word_count > 1100:
        suggestions.append({
            "priority": "medium",
            "title": "Tighten resume length",
            "detail": f"Your resume has ~{word_count} words. For early/mid-career roles, trimming to 1–2 concise pages improves reviewer focus.",
        })
    elif word_count < 160:
        suggestions.append({
            "priority": "high",
            "title": "Expand project & technical details",
            "detail": f"Only ~{word_count} words were detected. Expand bullet points explaining problem, tech stack, and measurable result.",
        })

    if not suggestions:
        suggestions.append({
            "priority": "low",
            "title": "Strong baseline structure",
            "detail": "Your resume contains structured content and measurable context. Tailor your top skills list specifically to each target job description.",
        })

    return suggestions


async def extract_skills_with_ai(text: str) -> Tuple[List[Dict[str, Any]], List[Dict[str, str]], str]:
    """Use Groq API when configured; fall back transparently to deterministic taxonomy extraction."""
    base_skills = extract_skills_deterministic(text)
    word_count = len(re.findall(r"\b\w+\b", text))
    base_suggestions = build_resume_suggestions(text, base_skills, word_count)

    system_prompt = (
        "You are an expert technical recruiter and resume parser. "
        "Extract ONLY skills genuinely evidenced in the resume text. Do NOT invent skills. "
        "Return strict JSON with keys: "
        '{"skills": [{"name": str, "category": str, "proficiency": int (1-4 conservative), "evidence": str}], '
        '"suggestions": [{"priority": "high"|"medium"|"low", "title": str, "detail": str}]}. '
        "Deduplicate synonyms (e.g., JS -> JavaScript, K8s -> Kubernetes)."
    )
    user_prompt = f"Resume text:\n{text[:7000]}"

    raw = await groq_chat(
        [{"role": "system", "content": system_prompt}, {"role": "user", "content": user_prompt}],
        temperature=0.1,
        max_tokens=1400,
        json_mode=True,
    )
    parsed = safe_json_loads(raw)
    if not parsed or not isinstance(parsed.get("skills"), list):
        return base_skills, base_suggestions, "taxonomy_fallback"

    deduped: Dict[str, Dict[str, Any]] = {}
    for item in parsed["skills"]:
        if not isinstance(item, dict) or not item.get("name"):
            continue
        canon, cat = canonicalize_skill(str(item["name"]), str(item.get("category") or "General"))
        key = normalize_skill_name(canon)
        prof = int(item.get("proficiency", 2))
        prof = max(1, min(4, prof))
        if key not in deduped:
            deduped[key] = {
                "name": canon,
                "category": cat,
                "proficiency": prof,
                "evidence": str(item.get("evidence") or "Extracted from resume via Groq AI."),
            }

    # Merge any taxonomy matches AI might have missed
    for item in base_skills:
        key = normalize_skill_name(item["name"])
        if key not in deduped:
            deduped[key] = item

    suggestions = parsed.get("suggestions")
    clean_suggestions: List[Dict[str, str]] = []
    if isinstance(suggestions, list) and suggestions:
        for s in suggestions[:6]:
            if isinstance(s, dict) and s.get("title") and s.get("detail"):
                clean_suggestions.append({
                    "priority": str(s.get("priority", "medium")).lower(),
                    "title": str(s["title"]),
                    "detail": str(s["detail"]),
                })
    if not clean_suggestions:
        clean_suggestions = base_suggestions

    return sorted(deduped.values(), key=lambda x: (x["category"], x["name"])), clean_suggestions, "groq_ai"

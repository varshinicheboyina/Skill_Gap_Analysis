try:
    from .jobs import get_canonical_job_role, get_required_skills
except ImportError:
    from jobs import get_canonical_job_role, get_required_skills


def _unique_skills(skills: list[str]) -> list[str]:
    """Remove duplicate skills while preserving their first-seen spelling."""
    unique: list[str] = []
    seen: set[str] = set()
    for skill in skills:
        cleaned = skill.strip()
        if not cleaned:
            continue
        normalized = cleaned.casefold()
        if normalized not in seen:
            seen.add(normalized)
            unique.append(cleaned)
    return unique


def match_skills(student_skills: list[str], job_role: str) -> dict:
    """Compare student skills with a role and calculate the match percentage."""
    if not isinstance(job_role, str) or not job_role.strip():
        raise ValueError("Job role cannot be empty.")

    required_skills = get_required_skills(job_role)
    if required_skills is None:
        raise ValueError(f"Invalid job role: {job_role}")
    canonical_role = get_canonical_job_role(job_role)
    if canonical_role is None:
        raise ValueError(f"Invalid job role: {job_role}")

    if not isinstance(student_skills, list):
        raise ValueError("Student skills must be provided as a list.")

    unique_student_skills = _unique_skills(student_skills)
    if not unique_student_skills:
        raise ValueError("Student skills cannot be empty.")

    student_skill_names = {skill.casefold() for skill in unique_student_skills}
    matched_skills = [
        skill for skill in required_skills if skill.casefold() in student_skill_names
    ]
    missing_skills = [
        skill for skill in required_skills if skill.casefold() not in student_skill_names
    ]
    percentage = (len(matched_skills) / len(required_skills)) * 100

    return {
        "job_role": canonical_role,
        "match_percentage": round(percentage, 2),
        "matched_skills": matched_skills,
        "missing_skills": missing_skills,
    }

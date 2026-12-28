JOB_SKILLS = {
    "Backend Developer": ["Java", "Python", "SQL", "Spring Boot", "Git"],
    "Frontend Developer": ["HTML", "CSS", "JavaScript", "React", "Git"],
    "Data Analyst": ["Python", "SQL", "Excel", "Power BI", "Statistics"],
}


def get_required_skills(job_role: str) -> list[str] | None:
    """Return the required skills for a role, or None if the role is invalid."""
    for role, skills in JOB_SKILLS.items():
        if role.casefold() == job_role.strip().casefold():
            return skills.copy()
    return None


def get_canonical_job_role(job_role: str) -> str | None:
    """Return the configured spelling of a job role."""
    for role in JOB_SKILLS:
        if role.casefold() == job_role.strip().casefold():
            return role
    return None


def list_job_roles() -> list[str]:
    """Return all available job roles."""
    return list(JOB_SKILLS)

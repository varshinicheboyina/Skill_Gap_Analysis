try:
    from .jobs import JOB_SKILLS, list_job_roles
    from .matching import match_skills
except ImportError:
    from jobs import JOB_SKILLS, list_job_roles
    from matching import match_skills

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field, field_validator


app = FastAPI(title="Skill Gap Analysis API")


class MatchRequest(BaseModel):
    skills: list[str] = Field(..., min_length=1)
    job_role: str = Field(..., min_length=1)

    @field_validator("job_role")
    @classmethod
    def validate_job_role(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Job role cannot be empty.")
        if cleaned.casefold() not in {role.casefold() for role in JOB_SKILLS}:
            raise ValueError("Invalid job role.")
        return cleaned

    @field_validator("skills")
    @classmethod
    def validate_skills(cls, value: list[str]) -> list[str]:
        if not any(skill.strip() for skill in value if isinstance(skill, str)):
            raise ValueError("Student skills cannot be empty.")
        return value


@app.get("/")
def server_status():
    return {"status": "Server is running"}


@app.get("/jobs")
def get_jobs():
    return {"jobs": list_job_roles()}


@app.post("/match")
def match(request: MatchRequest):
    try:
        return match_skills(request.skills, request.job_role)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

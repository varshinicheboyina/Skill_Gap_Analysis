"""Pydantic models used by the recommendation module."""

from typing import Literal

from pydantic import BaseModel, Field, field_validator


class RecommendationRequest(BaseModel):
    """Input for generating learning recommendations."""

    missing_skills: list[str] = Field(default_factory=list)
    job_role: str

    @field_validator("missing_skills")
    @classmethod
    def validate_missing_skills(cls, skills: list[str]) -> list[str]:
        cleaned = []
        for skill in skills:
            if not isinstance(skill, str):
                raise ValueError("missing_skills must contain only strings")
            name = skill.strip()
            if name and name not in cleaned:
                cleaned.append(name)
        return cleaned

    @field_validator("job_role")
    @classmethod
    def validate_job_role(cls, job_role: str) -> str:
        job_role = job_role.strip()
        if not job_role:
            raise ValueError("job_role cannot be empty")
        return job_role


class SkillRecommendation(BaseModel):
    """Recommended learning content for one missing skill."""

    skill: str = Field(min_length=1)
    priority: Literal["High", "Medium", "Low"]
    topics: list[str] = Field(min_length=3)
    project: str = Field(min_length=1)

    @field_validator("skill", "project")
    @classmethod
    def validate_required_text(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("skill and project cannot be empty")
        return value

    @field_validator("topics")
    @classmethod
    def validate_topics(cls, topics: list[str]) -> list[str]:
        cleaned = []
        for topic in topics:
            if not isinstance(topic, str):
                raise ValueError("topics must contain only strings")
            topic = topic.strip()
            if topic:
                cleaned.append(topic)
        if len(cleaned) < 3:
            raise ValueError("at least three learning topics are required")
        return cleaned


class RecommendationResponse(BaseModel):
    """Response returned by the recommendation generator."""

    recommendations: list[SkillRecommendation] = Field(default_factory=list)

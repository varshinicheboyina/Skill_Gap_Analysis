from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
from urllib.parse import urlparse

from pydantic import BaseModel, EmailStr, Field, field_validator


def _validate_safe_http_url(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return ""
    parsed = urlparse(cleaned)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        raise ValueError("URL must start with http:// or https://")
    return cleaned


# ---------- Auth & Users ----------

class UserRegister(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=160)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)
    target_role: Optional[str] = Field(None, max_length=160)
    experience_level: str = Field("Entry Level", max_length=60)

    @field_validator("full_name")
    @classmethod
    def strip_full_name(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Full name must be at least 2 characters.")
        return cleaned


class UserLogin(BaseModel):
    email: EmailStr
    password: str
    remember_me: bool = False


class UserProfileUpdate(BaseModel):
    full_name: Optional[str] = Field(None, min_length=2, max_length=160)
    headline: Optional[str] = Field(None, max_length=220)
    target_role: Optional[str] = Field(None, max_length=160)
    experience_level: Optional[str] = Field(None, max_length=60)
    location: Optional[str] = Field(None, max_length=120)
    bio: Optional[str] = Field(None, max_length=1500)
    github_url: Optional[str] = Field(None, max_length=255)
    linkedin_url: Optional[str] = Field(None, max_length=255)
    portfolio_url: Optional[str] = Field(None, max_length=255)
    weekly_goal_hours: Optional[int] = Field(None, ge=1, le=80)
    notifications_enabled: Optional[bool] = None

    @field_validator("github_url", "linkedin_url", "portfolio_url")
    @classmethod
    def validate_links(cls, v: Optional[str]) -> Optional[str]:
        return _validate_safe_http_url(v)

    @field_validator("full_name")
    @classmethod
    def strip_name(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Full name must be at least 2 characters.")
        return cleaned


class UserOut(BaseModel):
    id: int
    email: str
    full_name: str
    headline: str
    target_role: Optional[str]
    experience_level: str
    location: str
    bio: str
    github_url: str
    linkedin_url: str
    portfolio_url: str
    weekly_goal_hours: int
    notifications_enabled: bool
    is_demo: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in_minutes: int = 10080
    user: UserOut


class NotificationOut(BaseModel):
    id: int
    title: str
    message: str
    kind: str
    is_read: bool
    created_at: datetime

    model_config = {"from_attributes": True}


# ---------- Skills ----------

class SkillCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    category: str = Field("General", max_length=80)
    proficiency: int = Field(3, ge=1, le=5)
    notes: str = Field("", max_length=255)


class SkillUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=120)
    category: Optional[str] = Field(None, max_length=80)
    proficiency: Optional[int] = Field(None, ge=1, le=5)
    notes: Optional[str] = Field(None, max_length=255)


class SkillOut(BaseModel):
    id: int
    name: str
    normalized_name: str
    category: str
    proficiency: int
    source: str
    notes: str
    updated_at: datetime

    model_config = {"from_attributes": True}


# ---------- Resume ----------

class ResumeOut(BaseModel):
    id: int
    filename: str
    file_size_bytes: int
    page_count: int
    word_count: int
    text_preview: str
    extracted_skills: List[Dict[str, Any]]
    suggestions: List[Dict[str, Any]]
    extraction_engine: str
    added_skills_count: int = 0
    created_at: datetime


# ---------- Jobs ----------

class RequiredSkillItem(BaseModel):
    name: str
    category: str
    required_level: int = Field(..., ge=1, le=5)
    weight: float = Field(1.0, gt=0)
    priority: str = "medium"


class JobOut(BaseModel):
    id: int
    slug: str
    title: str
    company: str
    category: str
    level: str
    location: str
    salary_range: str
    description: str
    responsibilities: List[str]
    required_skills: List[Dict[str, Any]]
    data_source: str
    source_note: str
    is_saved: bool = False
    quick_match_score: Optional[float] = None


class JobCompareRequest(BaseModel):
    job_ids: List[int] = Field(..., min_length=2, max_length=3)


# ---------- Matching / Skill Gap ----------

class AnalyzeRequest(BaseModel):
    job_id: int


class AnalysisOut(BaseModel):
    id: int
    job_id: int
    job_title: str
    company: str
    category: str
    data_source: str
    match_score: float
    matched_count: int
    weak_count: int
    missing_count: int
    breakdown: List[Dict[str, Any]]
    summary: str
    scoring_methodology: str
    created_at: datetime


# ---------- Learning Hub ----------

class BookmarkRequest(BaseModel):
    resource_key: str
    skill_name: str
    resource_type: str  # youtube | book | course
    title: str
    provider: str = ""
    url: str
    difficulty: str = "Beginner"
    duration: str = ""
    price_status: str = "Free"
    description: str = ""
    thumbnail_url: Optional[str] = None
    source_mode: str = "curated"
    is_saved: Optional[bool] = None
    is_completed: Optional[bool] = None
    logged_hours: Optional[float] = None


    @field_validator("url")
    @classmethod
    def validate_resource_url(cls, v: str) -> str:
        res = _validate_safe_http_url(v)
        if not res:
            raise ValueError("Resource URL is required.")
        return res


class ResourceStatusUpdate(BaseModel):
    is_saved: Optional[bool] = None
    is_completed: Optional[bool] = None
    logged_hours: Optional[float] = Field(None, ge=0, le=500)


# ---------- Roadmap ----------

class RoadmapGenerateRequest(BaseModel):
    job_id: Optional[int] = None
    duration_days: Literal[30, 60, 90] = 60
    weekly_hours: int = Field(10, ge=2, le=60)
    custom_focus: str = Field("", max_length=200)


class RoadmapTaskUpdate(BaseModel):
    is_completed: bool


class RoadmapTaskOut(BaseModel):
    id: int
    week_number: int
    title: str
    skill_focus: str
    description: str
    estimated_hours: float
    priority: str
    resources: List[Dict[str, Any]]
    is_completed: bool
    completed_at: Optional[datetime]


class RoadmapOut(BaseModel):
    id: int
    job_id: Optional[int]
    title: str
    duration_days: int
    weekly_hours: int
    target_role_title: str
    generation_engine: str
    completion_pct: float
    total_hours: float
    completed_hours: float
    tasks: List[RoadmapTaskOut]
    created_at: datetime


# ---------- AI Assistant ----------

class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    job_id: Optional[int] = None


class ChatMessageOut(BaseModel):
    id: int
    role: str
    content: str
    engine: str
    created_at: datetime

    model_config = {"from_attributes": True}

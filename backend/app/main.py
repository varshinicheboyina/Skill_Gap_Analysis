from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import (
    analytics,
    assistant,
    auth,
    jobs,
    matching,
    recommendations,
    resume,
    roadmap,
    skills,
    users,
)
from app.core.config import get_settings
from app.core.database import Base, SessionLocal, engine
from app.data.seed_data import CURATED_JOB_ROLES
from app.models.entities import JobRole


def seed_curated_jobs() -> None:
    db = SessionLocal()
    try:
        existing_slugs = {row.slug for row in db.query(JobRole.slug).all()}
        for item in CURATED_JOB_ROLES:
            if item["slug"] in existing_slugs:
                continue
            db.add(JobRole(
                slug=str(item["slug"]),
                title=str(item["title"]),
                company=str(item["company"]),
                category=str(item["category"]),
                level=str(item["level"]),
                location=str(item["location"]),
                salary_range=str(item["salary_range"]),
                description=str(item["description"]),
                responsibilities_json=list(item["responsibilities"]),  # type: ignore[arg-type]
                required_skills_json=list(item["required_skills"]),  # type: ignore[arg-type]
                data_source="curated_example",
                source_note="Curated benchmark role specification for skill-gap analysis",
            ))
        db.commit()
    finally:
        db.close()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    seed_curated_jobs()
    yield


settings = get_settings()

app = FastAPI(
    title="SkillBridge AI API",
    description="AI-powered career readiness, resume intelligence, explainable skill-gap analysis, and learning roadmap API.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health", tags=["System"])
def health_check():
    return {
        "status": "ok",
        "service": settings.app_name,
        "groq_enabled": settings.groq_enabled,
        "youtube_enabled": settings.youtube_enabled,
    }


prefix = settings.api_prefix
app.include_router(auth.router, prefix=prefix)
app.include_router(users.router, prefix=prefix)
app.include_router(resume.router, prefix=prefix)
app.include_router(skills.router, prefix=prefix)
app.include_router(jobs.router, prefix=prefix)
app.include_router(matching.router, prefix=prefix)
app.include_router(recommendations.router, prefix=prefix)
app.include_router(roadmap.router, prefix=prefix)
app.include_router(analytics.router, prefix=prefix)
app.include_router(assistant.router, prefix=prefix)

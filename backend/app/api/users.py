from __future__ import annotations

from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.entities import (
    JobRole,
    LearningResource,
    Notification,
    Roadmap,
    SavedJob,
    SkillGapAnalysis,
    User,
    UserSkill,
)
from app.schemas.api import NotificationOut, UserOut, UserProfileUpdate

router = APIRouter(prefix="/users", tags=["Users & Settings"])


@router.get("/profile", response_model=UserOut)
def get_profile(current_user: User = Depends(get_current_user)):
    return UserOut.model_validate(current_user)


@router.put("/profile", response_model=UserOut)
def update_profile(
    payload: UserProfileUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    data = payload.model_dump(exclude_unset=True)
    for field, value in data.items():
        setattr(current_user, field, value)
    db.commit()
    db.refresh(current_user)
    return UserOut.model_validate(current_user)


@router.get("/notifications", response_model=List[NotificationOut])
def list_notifications(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id)
        .order_by(Notification.created_at.desc())
        .limit(25)
        .all()
    )


@router.post("/notifications/{notif_id}/read", response_model=NotificationOut)
def mark_notification_read(
    notif_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    n = (
        db.query(Notification)
        .filter(Notification.id == notif_id, Notification.user_id == current_user.id)
        .first()
    )
    if not n:
        raise HTTPException(status_code=404, detail="Notification not found.")
    n.is_read = True
    db.commit()
    db.refresh(n)
    return n


@router.post("/notifications/read-all")
def mark_all_notifications_read(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    db.query(Notification).filter(Notification.user_id == current_user.id, Notification.is_read.is_(False)).update(
        {"is_read": True}
    )
    db.commit()
    return {"status": "ok"}


@router.get("/integrations-status")
def get_integrations_status(current_user: User = Depends(get_current_user)):
    settings = get_settings()
    return {
        "groq_ai": {
            "configured": settings.groq_enabled,
            "mode": "live" if settings.groq_enabled else "fallback",
            "model": settings.groq_model if settings.groq_enabled else None,
            "note": (
                "Groq LLM active for resume parsing, roadmaps, and Career Assistant."
                if settings.groq_enabled
                else "GROQ_API_KEY not set. Using transparent deterministic NLP taxonomy & context-grounded engine."
            ),
        },
        "youtube_api": {
            "configured": settings.youtube_enabled,
            "mode": "live" if settings.youtube_enabled else "search_urls",
            "note": (
                "YouTube Data API v3 active for live tutorials and playlists."
                if settings.youtube_enabled
                else "YOUTUBE_API_KEY not set. Serving real clickable YouTube search URLs (no fabricated video IDs)."
            ),
        },
        "books_api": {
            "configured": True,
            "mode": "google_books" if settings.google_books_enabled else "open_library",
            "note": (
                "Google Books API active with Open Library fallback."
                if settings.google_books_enabled
                else "Using Open Library public API (no key required) with verified search fallback."
            ),
        },
        "jobs_feed": {
            "configured": True,
            "mode": "curated_example",
            "note": "Role benchmarks are curated example specifications clearly badged inside Job Explorer.",
        },
    }


@router.get("/portfolio")
def get_portfolio_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    skills = db.query(UserSkill).filter(UserSkill.user_id == current_user.id).order_by(UserSkill.proficiency.desc()).all()
    saved_jobs = (
        db.query(JobRole)
        .join(SavedJob, SavedJob.job_id == JobRole.id)
        .filter(SavedJob.user_id == current_user.id)
        .all()
    )
    completed_resources = (
        db.query(LearningResource)
        .filter(LearningResource.user_id == current_user.id, LearningResource.is_completed.is_(True))
        .all()
    )
    latest_analysis = (
        db.query(SkillGapAnalysis)
        .filter(SkillGapAnalysis.user_id == current_user.id)
        .order_by(SkillGapAnalysis.created_at.desc())
        .first()
    )
    roadmaps = db.query(Roadmap).filter(Roadmap.user_id == current_user.id).all()
    completed_tasks = sum(1 for r in roadmaps for t in r.tasks if t.is_completed)
    total_tasks = sum(len(r.tasks) for r in roadmaps)

    by_category = {}
    for s in skills:
        by_category.setdefault(s.category, []).append({
            "name": s.name,
            "proficiency": s.proficiency,
            "source": s.source,
        })

    return {
        "user": UserOut.model_validate(current_user),
        "skills_by_category": by_category,
        "total_skills": len(skills),
        "latest_match_score": latest_analysis.match_score if latest_analysis else None,
        "saved_jobs": [
            {"id": j.id, "title": j.title, "company": j.company, "category": j.category, "data_source": j.data_source}
            for j in saved_jobs
        ],
        "completed_resources": [
            {"title": r.title, "provider": r.provider, "resource_type": r.resource_type, "skill_name": r.skill_name, "url": r.url}
            for r in completed_resources
        ],
        "roadmap_stats": {"completed_tasks": completed_tasks, "total_tasks": total_tasks},
    }

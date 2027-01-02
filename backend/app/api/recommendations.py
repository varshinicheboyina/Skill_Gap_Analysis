from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.entities import LearningResource, SkillGapAnalysis, User
from app.schemas.api import BookmarkRequest, ResourceStatusUpdate
from app.services.learning_service import gather_recommendations_for_skills
from app.services.matching_service import record_progress_snapshot

router = APIRouter(prefix="/recommendations", tags=["Learning Hub"])


def _serialize_db_resource(r: LearningResource) -> dict:
    return {
        "id": r.id,
        "resource_key": r.resource_key,
        "skill_name": r.skill_name,
        "resource_type": r.resource_type,
        "title": r.title,
        "provider": r.provider,
        "url": r.url,
        "difficulty": r.difficulty,
        "duration": r.duration,
        "price_status": r.price_status,
        "description": r.description,
        "thumbnail_url": r.thumbnail_url,
        "source_mode": r.source_mode,
        "is_saved": r.is_saved,
        "is_completed": r.is_completed,
        "logged_hours": r.logged_hours,
        "completed_at": r.completed_at,
    }


@router.get("/")
async def get_recommendations(
    skill: Optional[str] = Query(None, description="Specific skill filter"),
    difficulty: str = Query("All"),
    resource_type: str = Query("all", alias="type"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    settings = get_settings()
    latest = (
        db.query(SkillGapAnalysis)
        .filter(SkillGapAnalysis.user_id == current_user.id)
        .order_by(SkillGapAnalysis.created_at.desc())
        .first()
    )
    gap_skills = []
    if latest:
        gap_skills = [
            b["skill_name"]
            for b in (latest.breakdown_json or [])
            if b["status"] in ("missing", "weak")
        ]

    if skill and skill != "All":
        target_skills = [skill]
    elif gap_skills:
        target_skills = gap_skills[:4]
    else:
        target_skills = ["Python", "SQL", "Docker", "TypeScript"]

    items = await gather_recommendations_for_skills(target_skills, difficulty=difficulty, resource_type=resource_type)

    saved_rows = {
        r.resource_key: r
        for r in db.query(LearningResource).filter(LearningResource.user_id == current_user.id).all()
    }
    enriched = []
    for it in items:
        existing = saved_rows.get(it["resource_key"])
        enriched.append({
            **it,
            "id": existing.id if existing else None,
            "is_saved": existing.is_saved if existing else False,
            "is_completed": existing.is_completed if existing else False,
            "logged_hours": existing.logged_hours if existing else 0.0,
        })

    return {
        "gap_skills": gap_skills,
        "active_skills": target_skills,
        "integrations": {
            "youtube_mode": "youtube_api" if settings.youtube_enabled else "youtube_search_urls",
            "books_mode": "google_books" if settings.google_books_enabled else "open_library_api",
            "courses_mode": "curated_verified_and_platform_search",
        },
        "items": enriched,
    }


@router.get("/saved")
def list_saved_resources(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rows = (
        db.query(LearningResource)
        .filter(
            LearningResource.user_id == current_user.id,
            (LearningResource.is_saved.is_(True)) | (LearningResource.is_completed.is_(True)),
        )
        .order_by(LearningResource.created_at.desc())
        .all()
    )
    return [_serialize_db_resource(r) for r in rows]


@router.post("/bookmark")
def upsert_bookmark(
    payload: BookmarkRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    existing = (
        db.query(LearningResource)
        .filter(
            LearningResource.user_id == current_user.id,
            LearningResource.resource_key == payload.resource_key,
        )
        .first()
    )
    was_completed = existing.is_completed if existing else False
    if not existing:
        existing = LearningResource(
            user_id=current_user.id,
            resource_key=payload.resource_key,
            skill_name=payload.skill_name,
            resource_type=payload.resource_type,
            title=payload.title,
            provider=payload.provider,
            url=payload.url,
            difficulty=payload.difficulty,
            duration=payload.duration,
            price_status=payload.price_status,
            description=payload.description,
            thumbnail_url=payload.thumbnail_url,
            source_mode=payload.source_mode,
            is_saved=bool(payload.is_saved) if payload.is_saved is not None else True,
            is_completed=bool(payload.is_completed) if payload.is_completed is not None else False,
            logged_hours=float(payload.logged_hours or (2.0 if payload.is_completed else 0.0)),
            completed_at=datetime.now(timezone.utc) if payload.is_completed else None,
        )
        db.add(existing)
    else:
        if payload.is_saved is not None:
            existing.is_saved = payload.is_saved
        if payload.is_completed is not None:
            existing.is_completed = payload.is_completed
            existing.completed_at = datetime.now(timezone.utc) if payload.is_completed else None
            if payload.is_completed and (existing.logged_hours or 0) == 0:
                existing.logged_hours = float(payload.logged_hours or 2.0)
        if payload.logged_hours is not None:
            existing.logged_hours = float(payload.logged_hours)
    db.commit()
    db.refresh(existing)

    if existing.is_completed and not was_completed:
        record_progress_snapshot(db, current_user, f"Completed: {existing.skill_name}")
    return _serialize_db_resource(existing)


@router.patch("/{resource_id}/status")
def update_resource_status(
    resource_id: int,
    payload: ResourceStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    row = (
        db.query(LearningResource)
        .filter(LearningResource.id == resource_id, LearningResource.user_id == current_user.id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=404, detail="Saved resource not found.")
    was_completed = row.is_completed
    if payload.is_saved is not None:
        row.is_saved = payload.is_saved
    if payload.is_completed is not None:
        row.is_completed = payload.is_completed
        row.completed_at = datetime.now(timezone.utc) if payload.is_completed else None
        if payload.is_completed and row.logged_hours == 0:
            row.logged_hours = 2.0
    if payload.logged_hours is not None:
        row.logged_hours = payload.logged_hours
    db.commit()
    db.refresh(row)

    if row.is_completed and not was_completed:
        record_progress_snapshot(db, current_user, f"Completed: {row.skill_name}")
    return _serialize_db_resource(row)

from __future__ import annotations

from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.entities import JobRole, SavedJob, User, UserSkill
from app.schemas.api import JobCompareRequest, JobOut
from app.services.matching_service import compute_skill_gap

router = APIRouter(prefix="/jobs", tags=["Jobs"])


def _serialize_job(job: JobRole, saved_ids: set[int], user_skills: List[UserSkill]) -> JobOut:
    quick_score = compute_skill_gap(user_skills, job)["match_score"] if user_skills else None
    return JobOut(
        id=job.id,
        slug=job.slug,
        title=job.title,
        company=job.company,
        category=job.category,
        level=job.level,
        location=job.location,
        salary_range=job.salary_range,
        description=job.description,
        responsibilities=job.responsibilities_json or [],
        required_skills=job.required_skills_json or [],
        data_source=job.data_source,
        source_note=job.source_note,
        is_saved=job.id in saved_ids,
        quick_match_score=quick_score,
    )


@router.get("/", response_model=List[JobOut])
def list_jobs(
    q: Optional[str] = Query(None, description="Search title, company, or skill"),
    category: Optional[str] = Query(None),
    level: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(JobRole)
    if category and category != "All":
        query = query.filter(JobRole.category == category)
    if level and level != "All":
        query = query.filter(JobRole.level.ilike(f"%{level}%"))

    jobs = query.order_by(JobRole.title).all()
    if q:
        needle = q.lower().strip()
        filtered = []
        for j in jobs:
            skill_names = " ".join(str(s.get("name", "")) for s in (j.required_skills_json or []))
            haystack = f"{j.title} {j.company} {j.category} {j.description} {skill_names}".lower()
            if needle in haystack:
                filtered.append(j)
        jobs = filtered

    saved_ids = {
        s.job_id for s in db.query(SavedJob).filter(SavedJob.user_id == current_user.id).all()
    }
    user_skills = db.query(UserSkill).filter(UserSkill.user_id == current_user.id).all()
    return [_serialize_job(j, saved_ids, user_skills) for j in jobs]


@router.get("/saved/list", response_model=List[JobOut])
def list_saved_jobs(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    saved_rows = db.query(SavedJob).filter(SavedJob.user_id == current_user.id).all()
    saved_ids = {s.job_id for s in saved_rows}
    if not saved_ids:
        return []
    jobs = db.query(JobRole).filter(JobRole.id.in_(saved_ids)).all()
    user_skills = db.query(UserSkill).filter(UserSkill.user_id == current_user.id).all()
    return [_serialize_job(j, saved_ids, user_skills) for j in jobs]


@router.get("/{job_id}", response_model=JobOut)
def get_job(
    job_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    job = db.query(JobRole).filter(JobRole.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job role not found.")
    saved_ids = {
        s.job_id for s in db.query(SavedJob).filter(SavedJob.user_id == current_user.id).all()
    }
    user_skills = db.query(UserSkill).filter(UserSkill.user_id == current_user.id).all()
    return _serialize_job(job, saved_ids, user_skills)


@router.post("/{job_id}/save")
def save_job(
    job_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    job = db.query(JobRole).filter(JobRole.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job role not found.")
    existing = (
        db.query(SavedJob)
        .filter(SavedJob.user_id == current_user.id, SavedJob.job_id == job_id)
        .first()
    )
    if not existing:
        db.add(SavedJob(user_id=current_user.id, job_id=job_id))
        db.commit()
    return {"status": "saved", "job_id": job_id}


@router.delete("/{job_id}/save")
def unsave_job(
    job_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    row = (
        db.query(SavedJob)
        .filter(SavedJob.user_id == current_user.id, SavedJob.job_id == job_id)
        .first()
    )
    if row:
        db.delete(row)
        db.commit()
    return {"status": "removed", "job_id": job_id}


@router.post("/compare")
def compare_jobs(
    payload: JobCompareRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    jobs = db.query(JobRole).filter(JobRole.id.in_(payload.job_ids)).all()
    if len(jobs) < 2:
        raise HTTPException(status_code=400, detail="Select at least 2 valid roles to compare.")
    user_skills = db.query(UserSkill).filter(UserSkill.user_id == current_user.id).all()
    saved_ids = {
        s.job_id for s in db.query(SavedJob).filter(SavedJob.user_id == current_user.id).all()
    }

    all_skill_names = sorted({
        str(req["name"]) for j in jobs for req in (j.required_skills_json or [])
    })
    role_comparisons = []
    for j in jobs:
        gap = compute_skill_gap(user_skills, j)
        role_comparisons.append({
            "job": _serialize_job(j, saved_ids, user_skills).model_dump(),
            "match_score": gap["match_score"],
            "matched_count": gap["matched_count"],
            "weak_count": gap["weak_count"],
            "missing_count": gap["missing_count"],
            "skills_map": {b["skill_name"]: b for b in gap["breakdown"]},
        })

    return {"skills": all_skill_names, "roles": role_comparisons}

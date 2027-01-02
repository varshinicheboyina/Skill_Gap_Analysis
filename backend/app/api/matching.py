from __future__ import annotations

from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.entities import JobRole, Notification, SkillGapAnalysis, User, UserSkill
from app.schemas.api import AnalysisOut, AnalyzeRequest
from app.services.matching_service import (
    compute_company_demand,
    compute_skill_gap,
    record_progress_snapshot,
)

router = APIRouter(prefix="/matching", tags=["Skill Gap Analysis"])


def _serialize_analysis(a: SkillGapAnalysis, job: JobRole) -> AnalysisOut:
    return AnalysisOut(
        id=a.id,
        job_id=job.id,
        job_title=job.title,
        company=job.company,
        category=job.category,
        data_source=job.data_source,
        match_score=a.match_score,
        matched_count=a.matched_count,
        weak_count=a.weak_count,
        missing_count=a.missing_count,
        breakdown=a.breakdown_json or [],
        summary=a.summary,
        scoring_methodology=a.scoring_methodology,
        created_at=a.created_at,
    )


@router.post("/analyze", response_model=AnalysisOut, status_code=status.HTTP_201_CREATED)
def run_skill_gap_analysis(
    payload: AnalyzeRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    job = db.query(JobRole).filter(JobRole.id == payload.job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Selected job role not found.")

    user_skills = db.query(UserSkill).filter(UserSkill.user_id == current_user.id).all()
    gap = compute_skill_gap(user_skills, job)

    analysis = SkillGapAnalysis(
        user_id=current_user.id,
        job_id=job.id,
        match_score=gap["match_score"],
        matched_count=gap["matched_count"],
        weak_count=gap["weak_count"],
        missing_count=gap["missing_count"],
        breakdown_json=gap["breakdown"],
        summary=gap["summary"],
        scoring_methodology=gap["scoring_methodology"],
    )
    db.add(analysis)
    current_user.target_role = job.title
    db.commit()
    db.refresh(analysis)

    if current_user.notifications_enabled:
        db.add(Notification(
            user_id=current_user.id,
            title=f"Skill Gap Analyzed: {job.title}",
            message=f"Readiness score: {analysis.match_score}% ({analysis.matched_count} matched, {analysis.weak_count} weak, {analysis.missing_count} missing).",
            kind="success" if analysis.match_score >= 70 else "warning",
        ))
        db.commit()

    record_progress_snapshot(db, current_user, f"{job.title[:24]} ({analysis.match_score:.0f}%)", analysis)
    return _serialize_analysis(analysis, job)


@router.get("/latest", response_model=Optional[AnalysisOut])
def get_latest_analysis(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    a = (
        db.query(SkillGapAnalysis)
        .filter(SkillGapAnalysis.user_id == current_user.id)
        .order_by(SkillGapAnalysis.created_at.desc())
        .first()
    )
    if not a:
        return None
    job = db.query(JobRole).filter(JobRole.id == a.job_id).first()
    if not job:
        return None
    return _serialize_analysis(a, job)


@router.get("/history", response_model=List[AnalysisOut])
def get_analysis_history(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rows = (
        db.query(SkillGapAnalysis)
        .filter(SkillGapAnalysis.user_id == current_user.id)
        .order_by(SkillGapAnalysis.created_at.desc())
        .limit(15)
        .all()
    )
    job_ids = {a.job_id for a in rows}
    jobs_map = (
        {j.id: j for j in db.query(JobRole).filter(JobRole.id.in_(job_ids)).all()}
        if job_ids
        else {}
    )
    return [_serialize_analysis(a, jobs_map[a.job_id]) for a in rows if a.job_id in jobs_map]


@router.get("/company-demand")
def get_company_demand(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return compute_company_demand(db)

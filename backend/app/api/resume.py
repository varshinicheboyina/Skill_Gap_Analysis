from __future__ import annotations

from typing import List

from fastapi import APIRouter, Depends, File, HTTPException, Response, UploadFile, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.entities import JobRole, Notification, Resume, Roadmap, SkillGapAnalysis, User, UserSkill
from app.schemas.api import ResumeOut
from app.services.matching_service import record_progress_snapshot
from app.services.pdf_service import generate_career_report_pdf
from app.services.resume_service import extract_skills_with_ai, normalize_skill_name, parse_pdf_bytes

router = APIRouter(prefix="/resume", tags=["Resume Analysis"])


def _serialize_resume(r: Resume, added_count: int = 0) -> ResumeOut:
    return ResumeOut(
        id=r.id,
        filename=r.filename,
        file_size_bytes=r.file_size_bytes,
        page_count=r.page_count,
        word_count=r.word_count,
        text_preview=r.text_preview,
        extracted_skills=r.extracted_skills_json or [],
        suggestions=r.suggestions_json or [],
        extraction_engine=r.extraction_engine,
        added_skills_count=added_count,
        created_at=r.created_at,
    )


@router.post("/upload", response_model=ResumeOut, status_code=status.HTTP_201_CREATED)
async def upload_resume(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    settings = get_settings()
    filename = file.filename or "resume.pdf"
    if not filename.lower().endswith(".pdf"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only PDF files (.pdf) are supported for resume analysis.",
        )

    raw_bytes = await file.read()
    max_bytes = settings.max_resume_mb * 1024 * 1024
    if len(raw_bytes) == 0:
        raise HTTPException(status_code=400, detail="The uploaded file is empty.")
    if len(raw_bytes) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds the {settings.max_resume_mb} MB limit.",
        )

    try:
        parsed = parse_pdf_bytes(raw_bytes)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    extracted_skills, suggestions, engine = await extract_skills_with_ai(parsed["text"])

    resume = Resume(
        user_id=current_user.id,
        filename=filename,
        file_size_bytes=len(raw_bytes),
        page_count=parsed["page_count"],
        word_count=parsed["word_count"],
        text_preview=parsed["text_preview"],
        extracted_skills_json=extracted_skills,
        suggestions_json=suggestions,
        extraction_engine=engine,
    )
    db.add(resume)
    db.commit()
    db.refresh(resume)

    # Deduplicate and upsert extracted skills into user_skills (preserving higher manual ratings)
    existing_skills = {
        s.normalized_name: s
        for s in db.query(UserSkill).filter(UserSkill.user_id == current_user.id).all()
    }
    added_count = 0
    for item in extracted_skills:
        norm = normalize_skill_name(item["name"])
        if norm not in existing_skills:
            db.add(UserSkill(
                user_id=current_user.id,
                name=item["name"],
                normalized_name=norm,
                category=item["category"],
                proficiency=int(item.get("proficiency", 2)),
                source="resume",
                notes=str(item.get("evidence", ""))[:250],
            ))
            added_count += 1
    db.commit()

    if current_user.notifications_enabled:
        db.add(Notification(
            user_id=current_user.id,
            title="Resume Analyzed",
            message=f"Extracted {len(extracted_skills)} unique skills ({added_count} new) from {filename}.",
            kind="success",
        ))
        db.commit()

    record_progress_snapshot(db, current_user, f"Resume: {filename[:28]}")
    return _serialize_resume(resume, added_count)


@router.get("/latest", response_model=ResumeOut | None)
def get_latest_resume(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    r = (
        db.query(Resume)
        .filter(Resume.user_id == current_user.id)
        .order_by(Resume.created_at.desc())
        .first()
    )
    return _serialize_resume(r) if r else None


@router.get("/history", response_model=List[ResumeOut])
def get_resume_history(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rows = (
        db.query(Resume)
        .filter(Resume.user_id == current_user.id)
        .order_by(Resume.created_at.desc())
        .limit(10)
        .all()
    )
    return [_serialize_resume(r) for r in rows]


@router.delete("/{resume_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_resume(
    resume_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    r = (
        db.query(Resume)
        .filter(Resume.id == resume_id, Resume.user_id == current_user.id)
        .first()
    )
    if not r:
        raise HTTPException(status_code=404, detail="Resume not found.")
    db.delete(r)
    db.commit()


@router.get("/{resume_id}/suggestions")
def get_resume_suggestions(
    resume_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    r = (
        db.query(Resume)
        .filter(Resume.id == resume_id, Resume.user_id == current_user.id)
        .first()
    )
    if not r:
        raise HTTPException(status_code=404, detail="Resume not found.")
    return {"resume_id": r.id, "filename": r.filename, "suggestions": r.suggestions_json or []}


@router.get("/export-pdf")
def export_pdf_report(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    skills = db.query(UserSkill).filter(UserSkill.user_id == current_user.id).all()
    analysis = (
        db.query(SkillGapAnalysis)
        .filter(SkillGapAnalysis.user_id == current_user.id)
        .order_by(SkillGapAnalysis.created_at.desc())
        .first()
    )
    job_title = None
    company = None
    if analysis:
        job = db.query(JobRole).filter(JobRole.id == analysis.job_id).first()
        if job:
            job_title = job.title
            company = job.company

    roadmap = (
        db.query(Roadmap)
        .filter(Roadmap.user_id == current_user.id)
        .order_by(Roadmap.created_at.desc())
        .first()
    )
    pdf_bytes = generate_career_report_pdf(current_user, skills, analysis, job_title, company, roadmap)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="SkillBridge_AI_Career_Report.pdf"'},
    )

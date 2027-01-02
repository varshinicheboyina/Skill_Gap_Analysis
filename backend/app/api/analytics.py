from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.entities import (
    JobRole,
    LearningResource,
    ProgressSnapshot,
    Resume,
    Roadmap,
    SavedJob,
    SkillGapAnalysis,
    User,
    UserSkill,
)
from app.services.matching_service import compute_company_demand

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("/overview")
def get_dashboard_overview(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    skills = db.query(UserSkill).filter(UserSkill.user_id == current_user.id).all()
    latest_analysis = (
        db.query(SkillGapAnalysis)
        .filter(SkillGapAnalysis.user_id == current_user.id)
        .order_by(SkillGapAnalysis.created_at.desc())
        .first()
    )
    latest_job = None
    if latest_analysis:
        latest_job = db.query(JobRole).filter(JobRole.id == latest_analysis.job_id).first()

    roadmaps = (
        db.query(Roadmap)
        .filter(Roadmap.user_id == current_user.id)
        .order_by(Roadmap.created_at.desc())
        .all()
    )
    active_roadmap = roadmaps[0] if roadmaps else None
    total_tasks = sum(len(r.tasks) for r in roadmaps)
    completed_tasks = sum(1 for r in roadmaps for t in r.tasks if t.is_completed)
    task_hours = sum(float(t.estimated_hours) for r in roadmaps for t in r.tasks if t.is_completed)

    resources = db.query(LearningResource).filter(LearningResource.user_id == current_user.id).all()
    completed_resources = sum(1 for r in resources if r.is_completed)
    saved_resources = sum(1 for r in resources if r.is_saved)
    resource_hours = sum(float(r.logged_hours or 0.0) for r in resources)

    saved_jobs_count = db.query(SavedJob).filter(SavedJob.user_id == current_user.id).count()
    resume_count = db.query(Resume).filter(Resume.user_id == current_user.id).count()

    learning_progress = round((completed_tasks / total_tasks) * 100, 1) if total_tasks > 0 else 0.0

    # Category skill distribution
    cat_counts: dict[str, int] = {}
    for s in skills:
        cat_counts[s.category] = cat_counts.get(s.category, 0) + 1

    # Recommended next actions grounded in actual user state
    actions = []
    if resume_count == 0 and len(skills) == 0:
        actions.append({
            "title": "Upload your PDF resume",
            "detail": "Extract your current skills automatically to establish an honest readiness baseline.",
            "route": "/app/resume",
            "priority": "high",
        })
    if not latest_analysis:
        actions.append({
            "title": "Run your first Skill Gap Analysis",
            "detail": "Choose a target role in Job Explorer and inspect explainable matched, weak, and missing skills.",
            "route": "/app/jobs",
            "priority": "high",
        })
    elif latest_analysis.missing_count > 0 or latest_analysis.weak_count > 0:
        top_missing = [
            b["skill_name"]
            for b in (latest_analysis.breakdown_json or [])
            if b["status"] in ("missing", "weak")
        ][:2]
        if top_missing:
            actions.append({
                "title": f"Close gap in {', '.join(top_missing)}",
                "detail": "Explore verified courses, Open Library books, and tutorials in Learning Hub.",
                "route": "/app/learning",
                "priority": "high",
            })
    if not active_roadmap:
        actions.append({
            "title": "Generate a 30/60/90-day Roadmap",
            "detail": "Turn your real skill gaps into weekly actionable milestones with hour estimates.",
            "route": "/app/roadmap",
            "priority": "medium",
        })
    else:
        next_task = next((t for t in active_roadmap.tasks if not t.is_completed), None)
        if next_task:
            actions.append({
                "title": f"Week {next_task.week_number}: {next_task.title}",
                "detail": f"Focus skill: {next_task.skill_focus} · Est. {next_task.estimated_hours:.1f} hrs.",
                "route": "/app/roadmap",
                "priority": next_task.priority,
            })

    if not actions:
        actions.append({
            "title": "Explore additional target roles",
            "detail": "Compare your skill profile against other engineering or AI roles in Job Explorer.",
            "route": "/app/jobs",
            "priority": "low",
        })

    return {
        "is_demo": current_user.is_demo,
        "career_readiness_score": latest_analysis.match_score if latest_analysis else None,
        "target_role": latest_job.title if latest_job else current_user.target_role,
        "target_company": latest_job.company if latest_job else None,
        "skills_identified": len(skills),
        "matched_skills": latest_analysis.matched_count if latest_analysis else 0,
        "weak_skills": latest_analysis.weak_count if latest_analysis else 0,
        "missing_skills": latest_analysis.missing_count if latest_analysis else 0,
        "learning_progress_pct": learning_progress,
        "completed_tasks": completed_tasks,
        "total_tasks": total_tasks,
        "completed_resources": completed_resources,
        "saved_resources": saved_resources,
        "saved_jobs": saved_jobs_count,
        "total_learning_hours": round(task_hours + resource_hours, 1),
        "weekly_goal_hours": current_user.weekly_goal_hours,
        "category_distribution": [
            {"category": k, "count": v} for k, v in sorted(cat_counts.items(), key=lambda x: -x[1])
        ],
        "latest_analysis": (
            {
                "id": latest_analysis.id,
                "job_id": latest_analysis.job_id,
                "job_title": latest_job.title if latest_job else "",
                "company": latest_job.company if latest_job else "",
                "match_score": latest_analysis.match_score,
                "summary": latest_analysis.summary,
                "breakdown": latest_analysis.breakdown_json or [],
                "created_at": latest_analysis.created_at,
            }
            if latest_analysis
            else None
        ),
        "recommended_actions": actions[:4],
    }


@router.get("/progress")
def get_progress_analytics(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    snapshots = (
        db.query(ProgressSnapshot)
        .filter(ProgressSnapshot.user_id == current_user.id)
        .order_by(ProgressSnapshot.created_at.asc())
        .all()
    )
    analyses = (
        db.query(SkillGapAnalysis)
        .filter(SkillGapAnalysis.user_id == current_user.id)
        .order_by(SkillGapAnalysis.created_at.asc())
        .all()
    )
    previous_score = analyses[-2].match_score if len(analyses) >= 2 else None
    current_score = analyses[-1].match_score if analyses else None

    roadmaps = db.query(Roadmap).filter(Roadmap.user_id == current_user.id).all()
    total_tasks = sum(len(r.tasks) for r in roadmaps)
    completed_tasks = sum(1 for r in roadmaps for t in r.tasks if t.is_completed)
    task_hours = sum(float(t.estimated_hours) for r in roadmaps for t in r.tasks if t.is_completed)

    resources = db.query(LearningResource).filter(LearningResource.user_id == current_user.id).all()
    completed_courses = sum(1 for r in resources if r.is_completed)
    resource_hours = sum(float(r.logged_hours or 0.0) for r in resources)

    latest = analyses[-1] if analyses else None
    missing_skills = [
        b["skill_name"] for b in (latest.breakdown_json or []) if b["status"] == "missing"
    ] if latest else []
    acquired_skills = [
        s.name for s in db.query(UserSkill).filter(UserSkill.user_id == current_user.id).all()
    ]

    return {
        "has_real_history": len(snapshots) > 0,
        "previous_match_score": previous_score,
        "current_match_score": current_score,
        "score_delta": round(current_score - previous_score, 1) if (current_score is not None and previous_score is not None) else None,
        "skills_acquired_count": len(acquired_skills),
        "skills_still_missing": missing_skills,
        "learning_hours": round(task_hours + resource_hours, 1),
        "completed_courses": completed_courses,
        "roadmap_completion_pct": round((completed_tasks / total_tasks) * 100, 1) if total_tasks > 0 else 0.0,
        "completed_tasks": completed_tasks,
        "total_tasks": total_tasks,
        "timeline": [
            {
                "id": s.id,
                "label": s.label,
                "date": s.created_at.strftime("%b %d"),
                "timestamp": s.created_at.isoformat(),
                "match_score": s.match_score,
                "skills_count": s.skills_count,
                "matched_count": s.matched_count,
                "missing_count": s.missing_count,
                "completed_tasks": s.completed_tasks,
                "completed_resources": s.completed_resources,
                "learning_hours": s.learning_hours,
            }
            for s in snapshots
        ],
        "company_demand": compute_company_demand(db),
        "latest_breakdown": latest.breakdown_json if latest else [],
    }

from __future__ import annotations

from datetime import datetime, timezone
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.entities import JobRole, Notification, Roadmap, RoadmapTask, SkillGapAnalysis, User
from app.schemas.api import RoadmapGenerateRequest, RoadmapOut, RoadmapTaskOut, RoadmapTaskUpdate
from app.services.matching_service import record_progress_snapshot
from app.services.roadmap_service import generate_roadmap_plan

router = APIRouter(prefix="/roadmap", tags=["Roadmap"])


def _serialize_roadmap(r: Roadmap) -> RoadmapOut:
    tasks = list(r.tasks or [])
    total_hours = round(sum(float(t.estimated_hours) for t in tasks), 1)
    completed_hours = round(sum(float(t.estimated_hours) for t in tasks if t.is_completed), 1)
    pct = round((sum(1 for t in tasks if t.is_completed) / len(tasks)) * 100, 1) if tasks else 0.0
    return RoadmapOut(
        id=r.id,
        job_id=r.job_id,
        title=r.title,
        duration_days=r.duration_days,
        weekly_hours=r.weekly_hours,
        target_role_title=r.target_role_title,
        generation_engine=r.generation_engine,
        completion_pct=pct,
        total_hours=total_hours,
        completed_hours=completed_hours,
        tasks=[
            RoadmapTaskOut(
                id=t.id,
                week_number=t.week_number,
                title=t.title,
                skill_focus=t.skill_focus,
                description=t.description,
                estimated_hours=t.estimated_hours,
                priority=t.priority,
                resources=t.resources_json or [],
                is_completed=t.is_completed,
                completed_at=t.completed_at,
            )
            for t in tasks
        ],
        created_at=r.created_at,
    )


@router.get("/", response_model=List[RoadmapOut])
def list_roadmaps(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rows = (
        db.query(Roadmap)
        .filter(Roadmap.user_id == current_user.id)
        .order_by(Roadmap.created_at.desc())
        .all()
    )
    return [_serialize_roadmap(r) for r in rows]


@router.post("/generate", response_model=RoadmapOut, status_code=status.HTTP_201_CREATED)
async def generate_roadmap(
    payload: RoadmapGenerateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if payload.duration_days not in (30, 60, 90):
        raise HTTPException(status_code=400, detail="Duration must be 30, 60, or 90 days.")

    job = None
    analysis = None
    if payload.job_id:
        job = db.query(JobRole).filter(JobRole.id == payload.job_id).first()
        analysis = (
            db.query(SkillGapAnalysis)
            .filter(SkillGapAnalysis.user_id == current_user.id, SkillGapAnalysis.job_id == payload.job_id)
            .order_by(SkillGapAnalysis.created_at.desc())
            .first()
        )
    if not analysis:
        analysis = (
            db.query(SkillGapAnalysis)
            .filter(SkillGapAnalysis.user_id == current_user.id)
            .order_by(SkillGapAnalysis.created_at.desc())
            .first()
        )
        if analysis and not job:
            job = db.query(JobRole).filter(JobRole.id == analysis.job_id).first()

    target_title = job.title if job else (current_user.target_role or "Software Engineer")
    breakdown = analysis.breakdown_json if analysis else []

    plan = await generate_roadmap_plan(
        target_role_title=target_title,
        duration_days=payload.duration_days,
        weekly_hours=payload.weekly_hours,
        gap_breakdown=breakdown,
        custom_focus=payload.custom_focus,
    )

    roadmap = Roadmap(
        user_id=current_user.id,
        job_id=job.id if job else None,
        title=f"{target_title} · {payload.duration_days}-Day Plan",
        duration_days=payload.duration_days,
        weekly_hours=payload.weekly_hours,
        target_role_title=target_title,
        generation_engine=plan["engine"],
    )
    db.add(roadmap)
    current_user.weekly_goal_hours = payload.weekly_hours
    db.commit()
    db.refresh(roadmap)

    for task in plan["tasks"]:
        db.add(RoadmapTask(
            roadmap_id=roadmap.id,
            week_number=task["week_number"],
            title=task["title"],
            skill_focus=task["skill_focus"],
            description=task["description"],
            estimated_hours=task["estimated_hours"],
            priority=task["priority"],
            resources_json=task["resources"],
        ))
    db.commit()
    db.refresh(roadmap)

    if current_user.notifications_enabled:
        db.add(Notification(
            user_id=current_user.id,
            title="Learning Roadmap Generated",
            message=f"Created a {payload.duration_days}-day plan ({len(plan['tasks'])} tasks) for {target_title}.",
            kind="success",
        ))
        db.commit()
    return _serialize_roadmap(roadmap)


@router.patch("/tasks/{task_id}", response_model=RoadmapOut)
def toggle_roadmap_task(
    task_id: int,
    payload: RoadmapTaskUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    task = (
        db.query(RoadmapTask)
        .join(Roadmap, Roadmap.id == RoadmapTask.roadmap_id)
        .filter(RoadmapTask.id == task_id, Roadmap.user_id == current_user.id)
        .first()
    )
    if not task:
        raise HTTPException(status_code=404, detail="Roadmap task not found.")

    task.is_completed = payload.is_completed
    task.completed_at = datetime.now(timezone.utc) if payload.is_completed else None
    db.commit()

    roadmap = db.query(Roadmap).filter(Roadmap.id == task.roadmap_id).first()
    if payload.is_completed:
        record_progress_snapshot(db, current_user, f"Task: {task.skill_focus[:24]}")
    return _serialize_roadmap(roadmap)


@router.delete("/{roadmap_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_roadmap(
    roadmap_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    roadmap = (
        db.query(Roadmap)
        .filter(Roadmap.id == roadmap_id, Roadmap.user_id == current_user.id)
        .first()
    )
    if not roadmap:
        raise HTTPException(status_code=404, detail="Roadmap not found.")
    db.delete(roadmap)
    db.commit()

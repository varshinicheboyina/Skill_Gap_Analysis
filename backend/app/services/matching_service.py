from __future__ import annotations

from collections import Counter
from typing import Any, Dict, List

from sqlalchemy.orm import Session

from app.models.entities import (
    JobRole,
    LearningResource,
    ProgressSnapshot,
    Roadmap,
    SkillGapAnalysis,
    User,
    UserSkill,
)
from app.services.resume_service import normalize_skill_name

SCORING_METHODOLOGY = (
    "Explainable weighted ratio: each required skill earns credit min(user_proficiency / required_level, 1.0) "
    "weighted by employer importance. Matched: level >= required; Weak: 0 < level < required; Missing: absent."
)


def compute_skill_gap(user_skills: List[UserSkill], job: JobRole) -> Dict[str, Any]:
    skill_map: Dict[str, UserSkill] = {
        normalize_skill_name(s.name): s for s in user_skills
    }
    for s in user_skills:
        skill_map[s.normalized_name] = s

    required: List[Dict[str, Any]] = job.required_skills_json or []
    breakdown: List[Dict[str, Any]] = []

    weighted_earned = 0.0
    weighted_total = 0.0
    matched_count = 0
    weak_count = 0
    missing_count = 0

    for req in required:
        name = str(req["name"])
        category = str(req.get("category", "General"))
        required_level = int(req.get("required_level", 3))
        weight = float(req.get("weight", 1.0))
        priority = str(req.get("priority", "medium"))

        matched_user_skill = skill_map.get(normalize_skill_name(name))
        user_level = int(matched_user_skill.proficiency) if matched_user_skill else 0

        weighted_total += weight
        if user_level == 0:
            status = "missing"
            ratio = 0.0
            missing_count += 1
            explanation = (
                f"Not currently listed in your profile. {job.company} targets proficiency {required_level}/5."
            )
            recommendation = f"Start with structured beginner-to-intermediate training and a small portfolio project in {name}."
        elif user_level < required_level:
            status = "weak"
            ratio = user_level / required_level
            weak_count += 1
            gap = required_level - user_level
            explanation = (
                f"Your profile rates {name} at {user_level}/5 vs. target {required_level}/5 ({gap} level gap)."
            )
            recommendation = f"Deepen practical fluency in {name} through real-world projects and intermediate resources to reach {required_level}/5."
        else:
            status = "matched"
            ratio = 1.0
            matched_count += 1
            explanation = (
                f"Meets or exceeds the target requirement ({user_level}/5 vs. {required_level}/5 required)."
            )
            recommendation = f"Highlight concrete outcomes demonstrating {name} in your resume bullets and interviews."

        weighted_earned += weight * ratio
        breakdown.append({
            "skill_name": name,
            "category": category,
            "required_level": required_level,
            "user_level": user_level,
            "gap": max(0, required_level - user_level),
            "weight": weight,
            "priority": priority,
            "status": status,
            "credit_pct": round(ratio * 100, 1),
            "explanation": explanation,
            "recommendation": recommendation,
        })

    match_score = round((weighted_earned / weighted_total) * 100, 1) if weighted_total > 0 else 0.0

    # Sort so highest-priority gaps appear first
    status_order = {"missing": 0, "weak": 1, "matched": 2}
    prio_order = {"high": 0, "medium": 1, "low": 2}
    breakdown.sort(key=lambda item: (status_order[item["status"]], prio_order.get(item["priority"], 2), -item["weight"]))

    top_gaps = [b["skill_name"] for b in breakdown if b["status"] in ("missing", "weak")][:3]
    if not required:
        summary = "This role has no structured skill requirements yet."
    elif match_score >= 85:
        summary = (
            f"Strong alignment ({match_score}%) with {job.title} at {job.company}. "
            + (f"Polishing {', '.join(top_gaps)} will maximize interview readiness." if top_gaps else "All target skills are covered.")
        )
    elif match_score >= 60:
        summary = (
            f"Promising readiness ({match_score}%) for {job.title}. You have {matched_count} matched skills, "
            f"{weak_count} to strengthen, and {missing_count} missing. Prioritize {', '.join(top_gaps)} next."
        )
    else:
        summary = (
            f"Early-stage match ({match_score}%) for {job.title}. Closing high-priority gaps in "
            f"{', '.join(top_gaps) if top_gaps else 'core role skills'} will significantly boost your candidacy."
        )

    return {
        "match_score": match_score,
        "matched_count": matched_count,
        "weak_count": weak_count,
        "missing_count": missing_count,
        "breakdown": breakdown,
        "summary": summary,
        "scoring_methodology": SCORING_METHODOLOGY,
    }


def record_progress_snapshot(db: Session, user: User, label: str, latest_analysis: SkillGapAnalysis | None = None) -> ProgressSnapshot:
    skills_count = db.query(UserSkill).filter(UserSkill.user_id == user.id).count()
    if latest_analysis is None:
        latest_analysis = (
            db.query(SkillGapAnalysis)
            .filter(SkillGapAnalysis.user_id == user.id)
            .order_by(SkillGapAnalysis.created_at.desc())
            .first()
        )
    match_score = latest_analysis.match_score if latest_analysis else 0.0
    matched_count = latest_analysis.matched_count if latest_analysis else 0
    missing_count = latest_analysis.missing_count if latest_analysis else 0

    roadmaps = db.query(Roadmap).filter(Roadmap.user_id == user.id).all()
    completed_tasks = sum(1 for r in roadmaps for t in r.tasks if t.is_completed)
    task_hours = sum(t.estimated_hours for r in roadmaps for t in r.tasks if t.is_completed)

    resources = db.query(LearningResource).filter(LearningResource.user_id == user.id).all()
    completed_resources = sum(1 for r in resources if r.is_completed)
    resource_hours = sum(float(r.logged_hours or 0.0) for r in resources)

    snap = ProgressSnapshot(
        user_id=user.id,
        label=label,
        match_score=match_score,
        skills_count=skills_count,
        matched_count=matched_count,
        missing_count=missing_count,
        completed_tasks=completed_tasks,
        completed_resources=completed_resources,
        learning_hours=round(task_hours + resource_hours, 1),
    )
    db.add(snap)
    db.commit()
    db.refresh(snap)
    return snap


def compute_company_demand(db: Session) -> List[Dict[str, Any]]:
    jobs = db.query(JobRole).all()
    skill_counts: Counter[str] = Counter()
    category_demand: Dict[str, Counter[str]] = {}
    for job in jobs:
        for req in job.required_skills_json or []:
            sname = str(req["name"])
            skill_counts[sname] += 1
            category_demand.setdefault(sname, Counter())[job.category] += 1

    total_jobs = max(len(jobs), 1)
    top_skills = []
    for skill, count in skill_counts.most_common(10):
        top_cat = category_demand[skill].most_common(1)[0][0] if category_demand[skill] else "General"
        top_skills.append({
            "skill": skill,
            "job_count": count,
            "demand_pct": round((count / total_jobs) * 100, 1),
            "primary_category": top_cat,
        })
    return top_skills

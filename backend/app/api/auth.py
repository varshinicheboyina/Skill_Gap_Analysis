from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import create_access_token, get_current_user, hash_password, verify_password
from app.models.entities import (
    JobRole,
    Notification,
    Roadmap,
    RoadmapTask,
    SkillGapAnalysis,
    User,
    UserSkill,
)
from app.schemas.api import TokenResponse, UserLogin, UserOut, UserRegister
from app.services.matching_service import compute_skill_gap, record_progress_snapshot
from app.services.resume_service import normalize_skill_name
from app.services.roadmap_service import _default_task_resources

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register_user(payload: UserRegister, db: Session = Depends(get_db)):
    email = payload.email.lower().strip()
    existing = db.query(User).filter(User.email == email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        email=email,
        password_hash=hash_password(payload.password),
        full_name=payload.full_name.strip(),
        headline=f"Aspiring {payload.target_role}" if payload.target_role else "Building Career Readiness",
        target_role=payload.target_role,
        experience_level=payload.experience_level,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    db.add(Notification(
        user_id=user.id,
        title="Welcome to SkillBridge AI",
        message="Upload your PDF resume or add skills manually to unlock your first explainable skill-gap analysis.",
        kind="info",
    ))
    db.commit()

    token_ttl = 60 * 24 * 7
    token = create_access_token(str(user.id), expires_minutes=token_ttl)
    return TokenResponse(access_token=token, expires_in_minutes=token_ttl, user=UserOut.model_validate(user))


@router.get("/check-email")
def check_email_availability(email: str, db: Session = Depends(get_db)):
    normalized = email.lower().strip()
    if not normalized or "@" not in normalized:
        return {"available": False, "valid": False}
    exists = db.query(User.id).filter(User.email == normalized).first() is not None
    return {"available": not exists, "valid": True}


@router.post("/login", response_model=TokenResponse)
def login_user(payload: UserLogin, db: Session = Depends(get_db)):
    email = payload.email.lower().strip()
    user = db.query(User).filter(User.email == email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    # Shorter session when Remember Me is unchecked (12 hours vs 7 days)
    token_ttl = 60 * 24 * 7 if payload.remember_me else 60 * 12
    token = create_access_token(str(user.id), expires_minutes=token_ttl)
    return TokenResponse(access_token=token, expires_in_minutes=token_ttl, user=UserOut.model_validate(user))


@router.post("/logout")
def logout_user():
    """Stateless JWT logout endpoint; client clears stored session tokens."""
    return {"status": "logged_out"}


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)):
    return UserOut.model_validate(current_user)


@router.post("/demo", response_model=TokenResponse)
def start_demo_session(db: Session = Depends(get_db)):
    """Creates or returns an explicitly labeled demo workspace so evaluators can explore immediately."""
    demo_email = "demo@skillbridge.ai"
    user = db.query(User).filter(User.email == demo_email).first()
    if not user:
        user = User(
            email=demo_email,
            password_hash=hash_password("SkillBridgeDemo#2027"),
            full_name="Aarav Mehta (Demo)",
            headline="Final-Year CS Student · Full-Stack & Cloud Enthusiast",
            target_role="Full-Stack Software Engineer",
            experience_level="Entry Level",
            location="Bengaluru, India",
            bio="Demo workspace populated with realistic sample skills and a live computed gap analysis against curated role benchmarks. Edit any skill or upload your own resume to test.",
            github_url="https://github.com/skillbridge-demo",
            linkedin_url="https://linkedin.com/in/skillbridge-demo",
            weekly_goal_hours=12,
            is_demo=True,
        )
        db.add(user)
        db.commit()
        db.refresh(user)

        sample_skills = [
            ("Python", "Programming Languages", 4),
            ("JavaScript", "Programming Languages", 4),
            ("TypeScript", "Programming Languages", 3),
            ("React", "Frontend", 4),
            ("Tailwind CSS", "Frontend", 4),
            ("HTML5", "Frontend", 4),
            ("CSS3", "Frontend", 4),
            ("REST APIs", "Backend & APIs", 3),
            ("FastAPI", "Backend & APIs", 3),
            ("SQL", "Programming Languages", 3),
            ("Git", "Tools & Practices", 4),
            ("Linux", "Cloud & DevOps", 2),
        ]
        for sname, scat, prof in sample_skills:
            db.add(UserSkill(
                user_id=user.id,
                name=sname,
                normalized_name=normalize_skill_name(sname),
                category=scat,
                proficiency=prof,
                source="resume",
                notes="Sample demo profile skill",
            ))
        db.commit()

        job = db.query(JobRole).filter(JobRole.slug == "fullstack-software-engineer-vercel").first()
        if job:
            user_skills = db.query(UserSkill).filter(UserSkill.user_id == user.id).all()
            gap = compute_skill_gap(user_skills, job)
            analysis = SkillGapAnalysis(
                user_id=user.id,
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
            db.commit()
            db.refresh(analysis)

            roadmap = Roadmap(
                user_id=user.id,
                job_id=job.id,
                title="Full-Stack Readiness Plan (Demo)",
                duration_days=30,
                weekly_hours=12,
                target_role_title=job.title,
                generation_engine="structured_fallback",
            )
            db.add(roadmap)
            db.commit()
            db.refresh(roadmap)

            demo_tasks = [
                (1, "PostgreSQL Schema Design & Indexing", "PostgreSQL", "Learn normalization, joins, EXPLAIN ANALYZE, and indexing basics.", 6.0, "high", True),
                (1, "Dockerize a FastAPI + React App", "Docker", "Write clean multi-stage Dockerfiles and run services with Compose.", 6.0, "medium", False),
                (2, "Automated API & Component Testing", "Automated Testing", "Add pytest suites for REST endpoints and Vitest checks for key UI flows.", 6.0, "medium", False),
                (2, "Build CI/CD Pipeline with GitHub Actions", "CI/CD", "Automate linting, tests, and build verification on every pull request.", 6.0, "medium", False),
                (3, "Advanced TypeScript Patterns", "TypeScript", "Master generics, discriminated unions, and API contract safety.", 6.0, "high", False),
                (3, "REST API Auth & Validation Hardening", "REST APIs", "Practice rate limiting, pagination, error contracts, and JWT refresh.", 6.0, "medium", False),
                (4, "Capstone Integration & Resume Polish", "Full-Stack Software Engineer", "Ship a deployed portfolio project and re-run Skill Gap Analysis.", 10.0, "high", False),
            ]
            for wk, title, focus, desc, hrs, prio, done in demo_tasks:
                db.add(RoadmapTask(
                    roadmap_id=roadmap.id,
                    week_number=wk,
                    title=title,
                    skill_focus=focus,
                    description=desc,
                    estimated_hours=hrs,
                    priority=prio,
                    resources_json=_default_task_resources(focus),
                    is_completed=done,
                ))
            db.commit()
            record_progress_snapshot(db, user, "Initial Demo Analysis", analysis)

        db.add(Notification(
            user_id=user.id,
            title="Demo Workspace Loaded",
            message="You are viewing clearly labeled sample data. Upload your own PDF resume anytime for a personal analysis.",
            kind="info",
        ))
        db.commit()

    token = create_access_token(str(user.id))
    return TokenResponse(access_token=token, user=UserOut.model_validate(user))

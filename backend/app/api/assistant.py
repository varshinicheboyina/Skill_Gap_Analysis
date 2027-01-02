from __future__ import annotations

from typing import List

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.entities import ChatMessage, JobRole, Resume, Roadmap, SkillGapAnalysis, User, UserSkill
from app.schemas.api import ChatMessageOut, ChatRequest
from app.services.ai_service import groq_chat

router = APIRouter(prefix="/assistant", tags=["AI Career Assistant"])


def _build_context_fallback_reply(
    question: str,
    user: User,
    skills: List[UserSkill],
    analysis: SkillGapAnalysis | None,
    job: JobRole | None,
    resume: Resume | None,
    roadmap: Roadmap | None,
) -> str:
    q = question.lower()
    skill_names = [s.name for s in skills]
    missing = [b for b in (analysis.breakdown_json or []) if b["status"] == "missing"] if analysis else []
    weak = [b for b in (analysis.breakdown_json or []) if b["status"] == "weak"] if analysis else []
    matched = [b for b in (analysis.breakdown_json or []) if b["status"] == "matched"] if analysis else []
    role_label = f"{job.title} at {job.company}" if job else (user.target_role or "your target role")

    if "resume" in q:
        lines = ["Here is resume feedback grounded in your SkillBridge AI profile:"]
        if resume and resume.suggestions_json:
            for s in resume.suggestions_json[:4]:
                lines.append(f"- **[{s.get('priority', 'medium').upper()}] {s['title']}:** {s['detail']}")
        else:
            lines.append("- Upload a PDF resume on the **Resume Analysis** page so I can give document-specific suggestions.")
            lines.append("- Lead bullets with action verbs and measurable impact (latency, revenue, users, test coverage).")
            lines.append("- Mirror exact keywords from your target role description without claiming skills you cannot defend.")
        if missing:
            lines.append(f"\nOnce you build hands-on evidence in **{', '.join(m['skill_name'] for m in missing[:3])}**, add those projects to your resume.")
        return "\n".join(lines)

    if "ready" in q:
        if not analysis:
            return (
                f"You currently have **{len(skills)} skills** logged, and no Skill Gap Analysis saved yet. "
                "Run an analysis against a role in **Job Explorer** so I can give you an explainable readiness verdict."
            )
        score = analysis.match_score
        verdict = (
            "You are in a **strong position to apply** while refining a couple of interview topics."
            if score >= 80
            else "You have a **solid foundation**, and targeted prep on 2–3 high-priority gaps will make you much more competitive."
            if score >= 55
            else "You are in an **early build phase** for this role. Focus on core missing skills before prioritizing applications."
        )
        top_gaps = ", ".join(x["skill_name"] for x in (missing + weak)[:4]) or "none"
        return (
            f"### Readiness Snapshot for {role_label}\n"
            f"- **Match Score:** {score:.1f}%\n"
            f"- **Breakdown:** {len(matched)} matched, {len(weak)} weak, {len(missing)} missing\n\n"
            f"{verdict}\n\n"
            f"**Top focus areas:** {top_gaps}."
        )

    if "plan" in q or "roadmap" in q or "learn next" in q or "next" in q:
        priorities = (missing + weak)[:4]
        if not priorities:
            return (
                f"You have logged **{len(skills)} skills**"
                + (f" ({', '.join(skill_names[:6])})." if skill_names else ".")
                + " Run a Skill Gap Analysis in **Job Explorer** so I can sequence a prioritized learning plan tailored to your target role."
            )
        lines = [f"### Recommended Learning Priority for {role_label}"]
        for idx, p in enumerate(priorities, start=1):
            lines.append(
                f"{idx}. **{p['skill_name']}** ({p['status']}, {p['priority']} priority) — currently {p['user_level']}/5 vs target {p['required_level']}/5. {p['recommendation']}"
            )
        if roadmap:
            done = sum(1 for t in roadmap.tasks if t.is_completed)
            lines.append(f"\nYou already have **{roadmap.title}** ({done}/{len(roadmap.tasks)} tasks completed) — continue there or generate an updated 30/60/90-day plan in **My Roadmap**.")
        else:
            lines.append(f"\nBudgeting **{user.weekly_goal_hours} hrs/week**, head to **My Roadmap** to generate a structured 30, 60, or 90-day schedule.")
        return "\n".join(lines)

    if "gap" in q or "explain" in q or "important" in q:
        if not analysis:
            return "Run a **Skill Gap Analysis** first so I can explain each matched, weak, and missing skill requirement against your target job."
        lines = [f"### Skill Gap Explanation for {role_label} ({analysis.match_score:.1f}% Match)"]
        if missing:
            lines.append("**Missing (highest impact to add):** " + ", ".join(f"{m['skill_name']} (target {m['required_level']}/5)" for m in missing[:5]))
        if weak:
            lines.append("**Weak (build depth):** " + ", ".join(f"{w['skill_name']} ({w['user_level']}/{w['required_level']})" for w in weak[:5]))
        if matched:
            lines.append("**Matched (showcase in interviews):** " + ", ".join(m["skill_name"] for m in matched[:6]))
        lines.append("\nScoring is weighted by employer importance: `min(your_level / required_level, 1.0)`.")
        return "\n".join(lines)

    return (
        f"I'm your SkillBridge AI Career Assistant (currently using the **context-grounded local engine** because `GROQ_API_KEY` is not set).\n\n"
        f"**Your Live Profile Context:**\n"
        f"- Skills logged: **{len(skills)}**\n"
        f"- Target role: **{role_label}**\n"
        f"- Latest readiness score: **{f'{analysis.match_score:.1f}%' if analysis else 'Not analyzed yet'}**\n\n"
        "Ask me things like:\n"
        "- *What should I learn next?*\n"
        "- *Am I ready for this job?*\n"
        "- *Explain my skill gaps.*\n"
        "- *How do I improve my resume?*\n"
        "- *Create a learning plan.*"
    )


@router.get("/history", response_model=List[ChatMessageOut])
def get_chat_history(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return (
        db.query(ChatMessage)
        .filter(ChatMessage.user_id == current_user.id)
        .order_by(ChatMessage.created_at.asc())
        .limit(80)
        .all()
    )


@router.post("/chat", response_model=ChatMessageOut)
async def send_chat_message(
    payload: ChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    user_msg = ChatMessage(
        user_id=current_user.id,
        role="user",
        content=payload.message.strip(),
        engine="user",
    )
    db.add(user_msg)
    db.commit()

    skills = db.query(UserSkill).filter(UserSkill.user_id == current_user.id).all()
    analysis_query = db.query(SkillGapAnalysis).filter(SkillGapAnalysis.user_id == current_user.id)
    if payload.job_id:
        analysis_query = analysis_query.filter(SkillGapAnalysis.job_id == payload.job_id)
    analysis = analysis_query.order_by(SkillGapAnalysis.created_at.desc()).first()
    job = db.query(JobRole).filter(JobRole.id == analysis.job_id).first() if analysis else None
    resume = (
        db.query(Resume)
        .filter(Resume.user_id == current_user.id)
        .order_by(Resume.created_at.desc())
        .first()
    )
    roadmap = (
        db.query(Roadmap)
        .filter(Roadmap.user_id == current_user.id)
        .order_by(Roadmap.created_at.desc())
        .first()
    )

    # Privacy-conscious context summary (no passwords, tokens, email, or raw resume PII)
    skill_ctx = ", ".join(f"{s.name} ({s.proficiency}/5)" for s in skills[:30]) or "None logged"
    gap_ctx = "No analysis run yet."
    if analysis and job:
        missing = [b["skill_name"] for b in (analysis.breakdown_json or []) if b["status"] == "missing"]
        weak = [b["skill_name"] for b in (analysis.breakdown_json or []) if b["status"] == "weak"]
        gap_ctx = (
            f"Target role: {job.title} at {job.company}. Match: {analysis.match_score:.1f}%. "
            f"Missing: {', '.join(missing[:8]) or 'none'}. Weak: {', '.join(weak[:8]) or 'none'}."
        )

    system_prompt = (
        "You are SkillBridge AI, an insightful, concise career coach. "
        "Base your advice strictly on the user's verified skill context below; never invent skills or scores. "
        "Use clean markdown bullets and bold headings.\n"
        f"Experience level: {current_user.experience_level}. Weekly study goal: {current_user.weekly_goal_hours} hrs.\n"
        f"User skills: {skill_ctx}.\n"
        f"Gap context: {gap_ctx}"
    )

    recent_history = (
        db.query(ChatMessage)
        .filter(ChatMessage.user_id == current_user.id)
        .order_by(ChatMessage.created_at.desc())
        .limit(8)
        .all()
    )
    llm_messages = [{"role": "system", "content": system_prompt}]
    for m in reversed(recent_history):
        llm_messages.append({"role": m.role, "content": m.content})

    ai_reply = await groq_chat(llm_messages, temperature=0.35, max_tokens=750)
    if ai_reply:
        engine = "groq_ai"
        content = ai_reply
    else:
        engine = "context_fallback"
        content = _build_context_fallback_reply(payload.message, current_user, skills, analysis, job, resume, roadmap)

    assistant_msg = ChatMessage(
        user_id=current_user.id,
        role="assistant",
        content=content,
        engine=engine,
    )
    db.add(assistant_msg)
    db.commit()
    db.refresh(assistant_msg)
    return ChatMessageOut.model_validate(assistant_msg)


@router.delete("/history")
def clear_chat_history(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    db.query(ChatMessage).filter(ChatMessage.user_id == current_user.id).delete()
    db.commit()
    return {"status": "cleared"}

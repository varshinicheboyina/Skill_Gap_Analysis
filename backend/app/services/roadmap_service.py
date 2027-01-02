from __future__ import annotations

from typing import Any, Dict, List, Optional
from urllib.parse import quote_plus

from app.services.ai_service import groq_chat, safe_json_loads


def _default_task_resources(skill: str) -> List[Dict[str, str]]:
    q = quote_plus(skill)
    return [
        {
            "type": "youtube",
            "title": f"{skill} Tutorial Search",
            "url": f"https://www.youtube.com/results?search_query={q}+complete+tutorial",
        },
        {
            "type": "course",
            "title": f"{skill} on Coursera",
            "url": f"https://www.coursera.org/search?query={q}",
        },
        {
            "type": "book",
            "title": f"{skill} Books (Open Library)",
            "url": f"https://openlibrary.org/search?q={q}",
        },
    ]


async def generate_roadmap_plan(
    target_role_title: str,
    duration_days: int,
    weekly_hours: int,
    gap_breakdown: List[Dict[str, Any]],
    custom_focus: str = "",
) -> Dict[str, Any]:
    weeks = max(4, round(duration_days / 7))
    missing_or_weak = [b for b in gap_breakdown if b["status"] in ("missing", "weak")]
    if not missing_or_weak:
        missing_or_weak = [
            {
                "skill_name": custom_focus or "System Design",
                "status": "weak",
                "priority": "high",
                "required_level": 4,
                "user_level": 2,
            },
            {
                "skill_name": "Automated Testing",
                "status": "weak",
                "priority": "medium",
                "required_level": 4,
                "user_level": 2,
            },
            {
                "skill_name": "Cloud & DevOps Fundamentals",
                "status": "missing",
                "priority": "medium",
                "required_level": 3,
                "user_level": 0,
            },
        ]

    # Try Groq AI for richer tailored weekly tasks
    skill_summary = ", ".join(
        f"{g['skill_name']} ({g['status']}, {g['priority']} priority)" for g in missing_or_weak[:8]
    )
    prompt = (
        f"Build a practical {weeks}-week ({duration_days}-day) learning roadmap for the target role '{target_role_title}'. "
        f"Budget: {weekly_hours} hours/week. Skill gaps: {skill_summary}. "
        f"{f'Extra user focus: {custom_focus}.' if custom_focus else ''} "
        'Return strict JSON: {"tasks": [{"week_number": int, "title": str, "skill_focus": str, "description": str, "estimated_hours": number, "priority": "high"|"medium"|"low"}]}. '
        "Create 1 to 2 actionable tasks per week covering fundamentals, hands-on mini-projects, and interview review."
    )
    raw = await groq_chat(
        [
            {"role": "system", "content": "You are an elite technical career coach. Output valid JSON only."},
            {"role": "user", "content": prompt},
        ],
        temperature=0.3,
        max_tokens=1600,
        json_mode=True,
    )
    parsed = safe_json_loads(raw)
    if parsed and isinstance(parsed.get("tasks"), list) and len(parsed["tasks"]) >= 3:
        tasks: List[Dict[str, Any]] = []
        for t in parsed["tasks"]:
            if not isinstance(t, dict) or not t.get("title"):
                continue
            skill = str(t.get("skill_focus") or missing_or_weak[0]["skill_name"])
            wk = max(1, min(weeks, int(t.get("week_number", 1))))
            tasks.append({
                "week_number": wk,
                "title": str(t["title"]),
                "skill_focus": skill,
                "description": str(t.get("description") or f"Complete hands-on practice focused on {skill}."),
                "estimated_hours": max(1.0, min(float(weekly_hours), float(t.get("estimated_hours", 4.0)))),
                "priority": str(t.get("priority", "medium")).lower() if str(t.get("priority", "medium")).lower() in ("high", "medium", "low") else "medium",
                "resources": _default_task_resources(skill),
            })
        if tasks:
            return {"engine": "groq_ai", "tasks": tasks}

    # Deterministic structured fallback grounded directly in real gap breakdown
    tasks = []
    for week in range(1, weeks + 1):
        focus = missing_or_weak[(week - 1) % len(missing_or_weak)]
        skill = str(focus["skill_name"])
        status = str(focus["status"])
        priority = str(focus.get("priority", "medium"))
        hrs_a = round(weekly_hours * 0.55, 1)
        hrs_b = round(weekly_hours * 0.45, 1)

        if week == weeks:
            tasks.append({
                "week_number": week,
                "title": f"Capstone Integration & Resume Polish for {target_role_title}",
                "skill_focus": skill,
                "description": (
                    f"Combine newly learned skills into a documented GitHub project, update resume bullets with quantified outcomes, "
                    f"and re-run Skill Gap Analysis to measure improvement."
                ),
                "estimated_hours": float(weekly_hours),
                "priority": "high",
                "resources": _default_task_resources(target_role_title),
            })
        elif status == "missing":
            tasks.append({
                "week_number": week,
                "title": f"Core Foundations: {skill}",
                "skill_focus": skill,
                "description": f"Work through official docs and introductory modules to establish working fluency in {skill}.",
                "estimated_hours": hrs_a,
                "priority": priority,
                "resources": _default_task_resources(skill),
            })
            tasks.append({
                "week_number": week,
                "title": f"Mini-Project Sprint: Apply {skill}",
                "skill_focus": skill,
                "description": f"Build a small end-to-end feature using {skill} and commit clean tests and README documentation.",
                "estimated_hours": hrs_b,
                "priority": "medium",
                "resources": _default_task_resources(skill),
            })
        else:
            tasks.append({
                "week_number": week,
                "title": f"Intermediate Deep Dive: {skill}",
                "skill_focus": skill,
                "description": f"Close your proficiency gap in {skill} by practicing production patterns, edge cases, and performance tuning.",
                "estimated_hours": hrs_a,
                "priority": priority,
                "resources": _default_task_resources(skill),
            })
            tasks.append({
                "week_number": week,
                "title": f"Mock Interview & Review: {skill}",
                "skill_focus": skill,
                "description": f"Solve 4–6 targeted {skill} scenarios and summarize key architecture trade-offs in your notes.",
                "estimated_hours": hrs_b,
                "priority": "low",
                "resources": _default_task_resources(skill),
            })

    return {"engine": "structured_fallback", "tasks": tasks}

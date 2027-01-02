from __future__ import annotations

import io
from datetime import datetime, timezone
from typing import List, Optional

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.platypus import (
    HRFlowable,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from app.models.entities import Roadmap, SkillGapAnalysis, User, UserSkill

NAVY = colors.HexColor("#0B1120")
TEAL = colors.HexColor("#0EA5A0")
INDIGO = colors.HexColor("#635BFF")
SLATE = colors.HexColor("#475569")
LIGHT_BG = colors.HexColor("#F1F5F9")
BORDER = colors.HexColor("#CBD5E1")
ROSE = colors.HexColor("#E11D48")
AMBER = colors.HexColor("#D97706")


def generate_career_report_pdf(
    user: User,
    skills: List[UserSkill],
    analysis: Optional[SkillGapAnalysis],
    job_title: Optional[str],
    company: Optional[str],
    roadmap: Optional[Roadmap],
) -> bytes:
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        leftMargin=1.8 * cm,
        rightMargin=1.8 * cm,
        topMargin=1.8 * cm,
        bottomMargin=1.8 * cm,
        title="SkillBridge AI Career Readiness Report",
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "SBTitle", parent=styles["Title"], textColor=NAVY, fontSize=22, spaceAfter=4, alignment=0
    )
    sub_style = ParagraphStyle("SBSub", parent=styles["Normal"], textColor=SLATE, fontSize=10, spaceAfter=12)
    h2_style = ParagraphStyle(
        "SBH2", parent=styles["Heading2"], textColor=NAVY, fontSize=13, spaceBefore=14, spaceAfter=6
    )
    body_style = ParagraphStyle("SBBody", parent=styles["Normal"], textColor=colors.HexColor("#1E293B"), fontSize=9.5, leading=14)

    story = []
    now_str = datetime.now(timezone.utc).strftime("%B %d, %Y")

    from xml.sax.saxutils import escape

    def _p(text: object, style: ParagraphStyle) -> Paragraph:
        return Paragraph(escape(str(text or "")), style)

    story.append(Paragraph("SkillBridge AI — Career Readiness Report", title_style))
    story.append(
        Paragraph(
            f"Prepared for {escape(user.full_name)} ({escape(user.email)}) &bull; Generated {escape(now_str)}",
            sub_style,
        )
    )
    story.append(HRFlowable(width="100%", thickness=1.5, color=TEAL, spaceAfter=12))

    # Executive Summary Table
    score_val = f"{analysis.match_score:.1f}%" if analysis else "N/A"
    target_label = f"{job_title} ({company})" if job_title and company else (user.target_role or "Not selected")
    matched = str(analysis.matched_count) if analysis else "0"
    weak = str(analysis.weak_count) if analysis else "0"
    missing = str(analysis.missing_count) if analysis else "0"

    kpi_data = [
        ["Target Role", "Readiness Score", "Skills Logged", "Matched", "Weak", "Missing"],
        [target_label, score_val, str(len(skills)), matched, weak, missing],
    ]
    kpi_table = Table(kpi_data, colWidths=[6.2 * cm, 2.7 * cm, 2.3 * cm, 2.0 * cm, 2.0 * cm, 2.0 * cm])
    kpi_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), NAVY),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, 0), 8.5),
        ("BACKGROUND", (0, 1), (-1, 1), LIGHT_BG),
        ("TEXTCOLOR", (0, 1), (-1, 1), NAVY),
        ("FONTNAME", (1, 1), (-1, 1), "Helvetica-Bold"),
        ("FONTSIZE", (0, 1), (-1, 1), 9.5),
        ("ALIGN", (1, 0), (-1, -1), "CENTER"),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("GRID", (0, 0), (-1, -1), 0.5, BORDER),
        ("TOPPADDING", (0, 0), (-1, -1), 7),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
    ]))
    story.append(kpi_table)

    if analysis:
        story.append(Spacer(1, 8))
        story.append(Paragraph("Executive Summary", h2_style))
        story.append(_p(analysis.summary, body_style))
        story.append(Spacer(1, 4))
        story.append(
            Paragraph(
                f"<i>Methodology:</i> {escape(analysis.scoring_methodology or '')}",
                ParagraphStyle("Meta", parent=body_style, fontSize=8, textColor=SLATE),
            )
        )

        story.append(Paragraph("Skill Gap Breakdown", h2_style))
        rows = [["Skill", "Category", "Status", "Your Level", "Required", "Priority"]]
        for item in analysis.breakdown_json or []:
            rows.append([
                item["skill_name"],
                item["category"],
                item["status"].title(),
                f"{item['user_level']}/5",
                f"{item['required_level']}/5",
                item["priority"].title(),
            ])
        table = Table(rows, colWidths=[4.2 * cm, 4.0 * cm, 2.2 * cm, 2.2 * cm, 2.2 * cm, 2.4 * cm])
        style_cmds = [
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#152238")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 8.2),
            ("GRID", (0, 0), (-1, -1), 0.4, BORDER),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, LIGHT_BG]),
            ("TOPPADDING", (0, 0), (-1, -1), 5),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ("ALIGN", (2, 0), (-1, -1), "CENTER"),
        ]
        for r_idx, item in enumerate(analysis.breakdown_json or [], start=1):
            st = item["status"]
            if st == "matched":
                style_cmds.append(("TEXTCOLOR", (2, r_idx), (2, r_idx), TEAL))
            elif st == "weak":
                style_cmds.append(("TEXTCOLOR", (2, r_idx), (2, r_idx), AMBER))
            else:
                style_cmds.append(("TEXTCOLOR", (2, r_idx), (2, r_idx), ROSE))
        table.setStyle(TableStyle(style_cmds))
        story.append(table)

    story.append(Paragraph("Verified User Skill Inventory", h2_style))
    if skills:
        s_rows = [["Skill", "Category", "Proficiency", "Source"]]
        for s in sorted(skills, key=lambda x: (x.category, x.name))[:30]:
            s_rows.append([s.name, s.category, f"{s.proficiency}/5", s.source.title()])
        stbl = Table(s_rows, colWidths=[5.4 * cm, 5.4 * cm, 3.2 * cm, 3.2 * cm])
        stbl.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), INDIGO),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 8.2),
            ("GRID", (0, 0), (-1, -1), 0.4, BORDER),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, LIGHT_BG]),
            ("TOPPADDING", (0, 0), (-1, -1), 4),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ]))
        story.append(stbl)
    else:
        story.append(Paragraph("No skills have been added yet.", body_style))

    if roadmap and roadmap.tasks:
        story.append(_p(f"Learning Roadmap: {roadmap.title} ({roadmap.duration_days} Days)", h2_style))
        r_rows = [["Week", "Task", "Skill Focus", "Hours", "Done"]]
        for t in roadmap.tasks[:20]:
            r_rows.append([f"W{t.week_number}", t.title, t.skill_focus, f"{t.estimated_hours:.1f}h", "Yes" if t.is_completed else "No"])
        rtbl = Table(r_rows, colWidths=[1.6 * cm, 7.6 * cm, 4.0 * cm, 2.0 * cm, 2.0 * cm])
        rtbl.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), NAVY),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 8.0),
            ("GRID", (0, 0), (-1, -1), 0.4, BORDER),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, LIGHT_BG]),
            ("TOPPADDING", (0, 0), (-1, -1), 4),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ("ALIGN", (0, 0), (0, -1), "CENTER"),
            ("ALIGN", (3, 0), (-1, -1), "CENTER"),
        ]))
        story.append(rtbl)

    story.append(Spacer(1, 16))
    story.append(Paragraph(
        "Generated by SkillBridge AI. Scores reflect user-supplied/extracted skills compared against benchmark role requirements.",
        ParagraphStyle("Footer", parent=body_style, fontSize=7.5, textColor=SLATE),
    ))

    doc.build(story)
    return buf.getvalue()

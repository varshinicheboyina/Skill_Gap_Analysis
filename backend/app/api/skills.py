from __future__ import annotations

from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.entities import User, UserSkill
from app.schemas.api import SkillCreate, SkillOut, SkillUpdate
from app.services.resume_service import canonicalize_skill, normalize_skill_name

router = APIRouter(prefix="/skills", tags=["Skills"])


@router.get("/", response_model=List[SkillOut])
def list_skills(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return (
        db.query(UserSkill)
        .filter(UserSkill.user_id == current_user.id)
        .order_by(UserSkill.category, UserSkill.name)
        .all()
    )


@router.post("/", response_model=SkillOut, status_code=status.HTTP_201_CREATED)
def add_skill(
    payload: SkillCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not payload.name.strip():
        raise HTTPException(status_code=400, detail="Skill name cannot be blank.")
    canon_name, canon_cat = canonicalize_skill(payload.name, payload.category)
    norm = normalize_skill_name(canon_name)
    existing = (
        db.query(UserSkill)
        .filter(UserSkill.user_id == current_user.id, UserSkill.normalized_name == norm)
        .first()
    )
    if existing:
        existing.proficiency = payload.proficiency
        if payload.category and payload.category != "General":
            existing.category = payload.category
        if payload.notes:
            existing.notes = payload.notes
        db.commit()
        db.refresh(existing)
        return existing

    skill = UserSkill(
        user_id=current_user.id,
        name=canon_name,
        normalized_name=norm,
        category=payload.category if payload.category != "General" else canon_cat,
        proficiency=payload.proficiency,
        source="manual",
        notes=payload.notes,
    )
    db.add(skill)
    db.commit()
    db.refresh(skill)
    return skill


@router.put("/{skill_id}", response_model=SkillOut)
def update_skill(
    skill_id: int,
    payload: SkillUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    skill = (
        db.query(UserSkill)
        .filter(UserSkill.id == skill_id, UserSkill.user_id == current_user.id)
        .first()
    )
    if not skill:
        raise HTTPException(status_code=404, detail="Skill not found.")

    if payload.name is not None:
        if not payload.name.strip():
            raise HTTPException(status_code=400, detail="Skill name cannot be blank.")
        canon_name, _ = canonicalize_skill(payload.name, skill.category)
        new_norm = normalize_skill_name(canon_name)
        if new_norm != skill.normalized_name:
            dup = (
                db.query(UserSkill)
                .filter(UserSkill.user_id == current_user.id, UserSkill.normalized_name == new_norm)
                .first()
            )
            if dup:
                raise HTTPException(status_code=409, detail=f"Skill '{canon_name}' already exists.")
        skill.name = canon_name
        skill.normalized_name = new_norm
    if payload.category is not None:
        skill.category = payload.category
    if payload.proficiency is not None:
        skill.proficiency = payload.proficiency
    if payload.notes is not None:
        skill.notes = payload.notes

    db.commit()
    db.refresh(skill)
    return skill


@router.delete("/{skill_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_skill(
    skill_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    skill = (
        db.query(UserSkill)
        .filter(UserSkill.id == skill_id, UserSkill.user_id == current_user.id)
        .first()
    )
    if not skill:
        raise HTTPException(status_code=404, detail="Skill not found.")
    db.delete(skill)
    db.commit()

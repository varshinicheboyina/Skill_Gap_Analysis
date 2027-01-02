from __future__ import annotations

import fitz
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

from app.core.database import Base, get_db
from app.core.security import create_access_token
from app.data.seed_data import CURATED_JOB_ROLES
from app.main import app
from app.models.entities import JobRole


@pytest.fixture(scope="module")
def client(tmp_path_factory):
    db_file = tmp_path_factory.mktemp("sb_test") / "test_skillbridge.db"
    test_engine = create_engine(
        f"sqlite:///{db_file}",
        connect_args={"check_same_thread": False},
        future=True,
    )

    @event.listens_for(test_engine, "connect")
    def _set_pragma(dbapi_connection, _connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine, future=True)
    Base.metadata.create_all(bind=test_engine)

    # Seed curated jobs into isolated test DB
    db = TestingSessionLocal()
    try:
        for item in CURATED_JOB_ROLES:
            db.add(JobRole(
                slug=str(item["slug"]),
                title=str(item["title"]),
                company=str(item["company"]),
                category=str(item["category"]),
                level=str(item["level"]),
                location=str(item["location"]),
                salary_range=str(item["salary_range"]),
                description=str(item["description"]),
                responsibilities_json=list(item["responsibilities"]),  # type: ignore[arg-type]
                required_skills_json=list(item["required_skills"]),  # type: ignore[arg-type]
                data_source="curated_example",
                source_note="Curated benchmark role specification for skill-gap analysis",
            ))
        db.commit()
    finally:
        db.close()

    def override_get_db():
        session = TestingSessionLocal()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()
    test_engine.dispose()


def _make_sample_pdf(text: str) -> bytes:
    doc = fitz.open()
    page = doc.new_page()
    page.insert_text((72, 72), text)
    pdf_bytes = doc.tobytes()
    doc.close()
    return pdf_bytes


def test_health_check(client: TestClient):
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_protected_endpoints_reject_unauthenticated(client: TestClient):
    for path in [
        "/api/v1/auth/me",
        "/api/v1/skills/",
        "/api/v1/jobs/",
        "/api/v1/analytics/overview",
        "/api/v1/resume/latest",
    ]:
        r = client.get(path)
        assert r.status_code == 401, f"{path} returned {r.status_code}"

    malformed = create_access_token("not-an-integer")
    r_bad = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {malformed}"})
    assert r_bad.status_code == 401


def test_full_user_journey(client: TestClient):
    # 0. Email availability check
    avail = client.get("/api/v1/auth/check-email", params={"email": "test.engineer@example.com"})
    assert avail.status_code == 200
    assert avail.json()["available"] is True

    # 1. Register & login
    reg = client.post("/api/v1/auth/register", json={
        "full_name": "Test & <Engineer>",
        "email": "test.engineer@example.com",
        "password": "StrongPassword123!",
        "target_role": "Full-Stack Software Engineer",
        "experience_level": "Entry Level",
    })
    assert reg.status_code == 201, reg.text
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Email is now taken
    taken = client.get("/api/v1/auth/check-email", params={"email": "TEST.ENGINEER@example.com"})
    assert taken.status_code == 200
    assert taken.json()["available"] is False

    # Duplicate register fails
    dup = client.post("/api/v1/auth/register", json={
        "full_name": "Dup",
        "email": "test.engineer@example.com",
        "password": "StrongPassword123!",
    })
    assert dup.status_code == 409

    # Invalid credentials rejected
    bad_login = client.post("/api/v1/auth/login", json={
        "email": "test.engineer@example.com",
        "password": "WrongPassword!",
    })
    assert bad_login.status_code == 401

    # Login with remember_me=False vs True
    short_login = client.post("/api/v1/auth/login", json={
        "email": "test.engineer@example.com",
        "password": "StrongPassword123!",
        "remember_me": False,
    })
    assert short_login.status_code == 200
    assert short_login.json()["expires_in_minutes"] == 60 * 12

    long_login = client.post("/api/v1/auth/login", json={
        "email": "test.engineer@example.com",
        "password": "StrongPassword123!",
        "remember_me": True,
    })
    assert long_login.status_code == 200
    assert long_login.json()["expires_in_minutes"] == 60 * 24 * 7

    # Logout endpoint works
    out = client.post("/api/v1/auth/logout")
    assert out.status_code == 200

    # Profile URL validation rejects unsafe scheme
    bad_url = client.put("/api/v1/users/profile", headers=headers, json={"github_url": "javascript:alert(1)"})
    assert bad_url.status_code == 422

    # 2. Upload real generated PDF resume
    resume_text = (
        "Test Engineer - GitHub: https://github.com/testeng\n"
        "Skills: Python, TypeScript, React, FastAPI, REST APIs, Git, SQL, python, js\n"
        "Experience: Built production web services serving 2500 users and improved latency by 40%.\n"
        "Projects: Developed an analytics dashboard using React and FastAPI."
    )
    pdf_bytes = _make_sample_pdf(resume_text)
    upload = client.post(
        "/api/v1/resume/upload",
        headers=headers,
        files={"file": ("resume.pdf", pdf_bytes, "application/pdf")},
    )
    assert upload.status_code == 201, upload.text
    data = upload.json()
    resume_id = data["id"]
    assert data["word_count"] > 15
    names = {s["name"] for s in data["extracted_skills"]}
    assert "Python" in names
    assert "React" in names
    assert "TypeScript" in names

    # Reject non-PDF
    bad = client.post(
        "/api/v1/resume/upload",
        headers=headers,
        files={"file": ("notes.txt", b"hello world", "text/plain")},
    )
    assert bad.status_code == 400

    # 3. Manual skill CRUD
    add = client.post("/api/v1/skills/", headers=headers, json={
        "name": "Docker",
        "category": "Cloud & DevOps",
        "proficiency": 2,
    })
    assert add.status_code == 201
    skill_id = add.json()["id"]
    upd = client.put(f"/api/v1/skills/{skill_id}", headers=headers, json={"proficiency": 3})
    assert upd.status_code == 200
    assert upd.json()["proficiency"] == 3

    blank = client.post("/api/v1/skills/", headers=headers, json={"name": "   "})
    assert blank.status_code == 400

    # 4. Job Explorer search, save & compare
    jobs = client.get("/api/v1/jobs/?q=Full-Stack", headers=headers)
    assert jobs.status_code == 200
    job_list = jobs.json()
    assert len(job_list) >= 1
    assert job_list[0]["data_source"] == "curated_example"
    job_id = job_list[0]["id"]

    all_jobs = client.get("/api/v1/jobs/", headers=headers).json()
    save = client.post(f"/api/v1/jobs/{job_id}/save", headers=headers)
    assert save.status_code == 200

    cmp_res = client.post("/api/v1/jobs/compare", headers=headers, json={"job_ids": [all_jobs[0]["id"], all_jobs[1]["id"]]})
    assert cmp_res.status_code == 200
    assert len(cmp_res.json()["roles"]) == 2

    # 5. Skill Gap Analysis
    gap = client.post("/api/v1/matching/analyze", headers=headers, json={"job_id": job_id})
    assert gap.status_code == 201, gap.text
    g = gap.json()
    assert 0 <= g["match_score"] <= 100
    assert g["matched_count"] + g["weak_count"] + g["missing_count"] == len(g["breakdown"])

    # 6. Learning Hub recommendations & bookmark
    recs = client.get("/api/v1/recommendations/?type=youtube&skill=PostgreSQL", headers=headers)
    assert recs.status_code == 200
    yt_items = recs.json()["items"]
    assert len(yt_items) >= 1
    assert "youtube.com" in yt_items[0]["url"]

    bm = client.post("/api/v1/recommendations/bookmark", headers=headers, json={
        **yt_items[0],
        "is_saved": True,
        "is_completed": True,
        "logged_hours": 2.5,
    })
    assert bm.status_code == 200
    assert bm.json()["is_completed"] is True

    # 7. Roadmap generate & toggle task (+ invalid duration rejected)
    bad_rm = client.post("/api/v1/roadmap/generate", headers=headers, json={
        "job_id": job_id,
        "duration_days": 45,
        "weekly_hours": 8,
    })
    assert bad_rm.status_code == 422

    rm = client.post("/api/v1/roadmap/generate", headers=headers, json={
        "job_id": job_id,
        "duration_days": 30,
        "weekly_hours": 8,
    })
    assert rm.status_code == 201, rm.text
    rm_data = rm.json()
    assert len(rm_data["tasks"]) >= 4
    first_task = rm_data["tasks"][0]
    toggled = client.patch(
        f"/api/v1/roadmap/tasks/{first_task['id']}",
        headers=headers,
        json={"is_completed": True},
    )
    assert toggled.status_code == 200
    assert toggled.json()["completion_pct"] > 0

    # 8. Analytics real snapshots (not empty, no fake history)
    prog = client.get("/api/v1/analytics/progress", headers=headers)
    assert prog.status_code == 200
    assert prog.json()["has_real_history"] is True
    assert len(prog.json()["timeline"]) >= 2

    # 9. AI Career Assistant
    chat = client.post("/api/v1/assistant/chat", headers=headers, json={"message": "Am I ready for this job?"})
    assert chat.status_code == 200
    assert "Match Score" in chat.json()["content"] or len(chat.json()["content"]) > 30

    # 10. PDF Report Export (including XML special chars in user name)
    pdf = client.get("/api/v1/resume/export-pdf", headers=headers)
    assert pdf.status_code == 200
    assert pdf.headers["content-type"] == "application/pdf"
    assert pdf.content[:4] == b"%PDF"

    # 11. User Isolation Check
    reg2 = client.post("/api/v1/auth/register", json={
        "full_name": "Second User",
        "email": "second.user@example.com",
        "password": "AnotherPassword123!",
    })
    assert reg2.status_code == 201
    headers2 = {"Authorization": f"Bearer {reg2.json()['access_token']}"}
    assert client.get("/api/v1/skills/", headers=headers2).json() == []
    assert client.get("/api/v1/resume/history", headers=headers2).json() == []
    assert client.delete(f"/api/v1/skills/{skill_id}", headers=headers2).status_code == 404
    assert client.delete(f"/api/v1/resume/{resume_id}", headers=headers2).status_code == 404
    assert client.patch(f"/api/v1/roadmap/tasks/{first_task['id']}", headers=headers2, json={"is_completed": False}).status_code == 404

    # Owner can delete own resume
    assert client.delete(f"/api/v1/resume/{resume_id}", headers=headers).status_code == 204

    # 12. Demo workspace endpoint
    demo = client.post("/api/v1/auth/demo")
    assert demo.status_code == 200
    assert demo.json()["user"]["is_demo"] is True

    # 13. Integration status never leaks secret keys
    integ = client.get("/api/v1/users/integrations-status", headers=headers)
    assert integ.status_code == 200
    integ_data = integ.json()
    assert "api_key" not in integ_data["groq_ai"]
    assert "api_key" not in integ_data["youtube_api"]
    assert "gsk_" not in str(integ_data)

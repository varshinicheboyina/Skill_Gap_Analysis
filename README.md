# SkillBridge AI

**Know Your Skills. Discover Your Gaps. Build Your Future.**

SkillBridge AI is a full-stack AI-powered career readiness and skill-gap intelligence platform built with **React + Vite + TypeScript + Tailwind CSS + Recharts + Framer Motion** on the frontend and **FastAPI + SQLAlchemy + SQLite + PyMuPDF + ReportLab** on the backend.

## Key Features
- **SaaS Landing Page**: Commercial-grade dark interface (`#0B1120` / `#111B2E` / `#152238`, teal `#16C7B7`, indigo `#8B7CFF`) with custom 3D artwork and interactive Recharts previews.
- **Secure Authentication & Demo Workspace**: PBKDF2-SHA256 salted password hashing, JWT sessions, isolated user workspaces, plus a clearly labeled one-click Demo Workspace.
- **Resume Analysis**: Drag-and-drop PDF upload parsed via **PyMuPDF**, Groq AI skill extraction (with transparent deterministic taxonomy fallback), synonym deduplication, resume improvement suggestions, and manual skill/proficiency editing.
- **Job Explorer**: Search titles, companies, and skills; category filters; clear `Curated Example` vs `Verified Live` badges; role detail modals; bookmarking; and side-by-side comparison of up to 3 roles.
- **Explainable Skill Gap Engine**: Weighted ratio scoring (`min(user_level / required_level, 1.0)`) classifying `matched`, `weak`, and `missing` skills with clear rationale and priority tags.
- **Advanced & Progress Analytics**: Interactive Recharts radar, doughnut, horizontal bar comparison, employer demand, and strictly verified historical trend charts (zero fabricated history).
- **AI Learning Hub**:
  - **YouTube**: YouTube Data API v3 when `YOUTUBE_API_KEY` is configured, otherwise real clickable YouTube search URLs (no fabricated video IDs).
  - **Books**: Google Books API (optional key) or public **Open Library API** with curated verified fallback links.
  - **Courses**: Canonical verified platform links across Coursera, edX, Udemy, freeCodeCamp, NPTEL, Microsoft Learn, and AWS Skill Builder.
  - Save bookmarks, mark completed, and log learning hours.
- **30 / 60 / 90-Day Learning Roadmap**: Weekly milestone timeline generated directly from real skill gaps, with clickable resources and persistent completion tracking.
- **AI Career Assistant**: Context-aware career coaching grounded in your live profile, with privacy safeguards (no email/passwords/raw PII sent to LLMs).
- **Profile, Portfolio, Settings & PDF Export**: Manage links, inspect transparent API integration status, and export a formatted PDF readiness report via ReportLab.

## Project Structure
```text
skillbridge-ai/
├── .env.example
├── start.sh
├── backend/
│   ├── requirements.txt
│   ├── app/
│   │   ├── main.py
│   │   ├── core/          # config, database, PBKDF2/JWT security
│   │   ├── models/        # SQLAlchemy ORM entities
│   │   ├── schemas/       # Pydantic v2 schemas
│   │   ├── data/          # Skill taxonomy, curated roles & verified courses
│   │   ├── services/      # Groq AI, PyMuPDF parser, matching, learning, roadmap, PDF
│   │   └── api/           # 10 modular FastAPI routers (/api/v1/*)
│   └── tests/test_api.py
└── frontend/
    ├── public/assets/hero-pathway.jpg
    └── src/
        ├── context/AuthContext.tsx
        ├── lib/api.ts
        ├── types/index.ts
        ├── components/    # AppShell & reusable UI primitives
        └── pages/         # Landing, Auth, Overview, Resume, Jobs, SkillGap, Learning, Roadmap, Analytics, Assistant, Profile, Settings
```

## Quick Start

### 1. Environment Variables (Optional API Keys)
```bash
cp .env.example .env
```
Set `GROQ_API_KEY` and/or `YOUTUBE_API_KEY` in `.env` for live LLM and YouTube metadata. Without them, every feature still works with transparent, clearly badged fallbacks.

### 2. Backend Setup
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
API docs are available at `http://localhost:8000/docs`.

### 3. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

## Running Tests & Production Build
```bash
# Backend integration tests
cd backend && .venv/bin/pytest -v

# Frontend TypeScript check & Vite build
cd frontend && npm run build
```

## Security Notes
- Never commit `.env` or API keys.
- All external AI/API calls execute on the FastAPI backend.
- Passwords use salted PBKDF2-SHA256 (310,000 iterations).

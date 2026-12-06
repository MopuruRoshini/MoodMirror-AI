# MoodMirror AI — Emotion-Aware AI Companion

MoodMirror AI is a privacy-first emotional wellness web application combining opt-in facial expression estimation (OpenCV + DeepFace), an empathetic AI companion, mood-matched music discovery, actionable wellness activities, and interactive mood analytics.

> **Important Ethical Note:** Facial expression analysis estimates outward visual cues only and is **not** a psychological diagnosis or certainty about how a user feels internally. Webcam images and video are processed transiently in memory and are **never** stored by default.

---

## Architecture Overview

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, Three.js / React Three Fiber, Lucide React, Recharts
- **Backend:** FastAPI, SQLAlchemy 2.0, Alembic, Pydantic v2, OpenCV, DeepFace, NumPy, JWT (`python-jose`), `bcrypt`
- **Database:** PostgreSQL 16/17
- **AI Engine:** OpenAI / Google Gemini via secure backend API with an automatic context-aware fallback wellness engine when API keys are unset

---

## Project Structure

```text
moodmirror-ai/
  frontend/
    src/
      animations/
      assets/
      charts/
      components/
      contexts/
      hooks/
      layouts/
      pages/
      services/
      types/
  backend/
    alembic/
    app/
      ai/
      api/
      core/
      database/
      emotion/
      models/
      schemas/
      services/
    main.py
    tests/
  database/
  docs/
  .env.example
  docker-compose.yml
  README.md
```

---

## Local Setup Instructions

### 1. Environment Configuration

Copy `.env.example` to `.env` (in the project root and/or `backend/.env`) and customize:

```bash
cp .env.example .env
```

Key variables:
- `DATABASE_URL`: PostgreSQL connection string (default: `postgresql+psycopg://postgres:postgres@localhost:5432/moodmirror_ai`)
- `SECRET_KEY`: Random secret for signing JWT access tokens
- `OPENAI_API_KEY` or `GEMINI_API_KEY` *(optional)*: Enables external LLM responses for the AI companion. When left blank, MoodMirror AI runs its built-in context-aware fallback engine and transparently displays the active mode.

### 2. Backend Setup

```bash
cd backend
pip install -r requirements.txt
alembic upgrade head
uvicorn main:app --reload --port 8000
```

Interactive API docs are available at `http://localhost:8000/docs`.

### 3. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

### 4. Docker Compose Setup

```bash
docker compose up --build
```

---

## Key Features & Privacy Controls

1. **Live Emotion Detection Studio (`/studio`)**
   - Requests webcam permission only when clicking **Start Camera**.
   - Captures a single frame in-memory and processes it via OpenCV + DeepFace without writing images to disk.
   - Displays face bounding boxes, estimated dominant expression (`Happy`, `Sad`, `Angry`, `Fearful`, `Surprised`, `Disgusted`, `Neutral`), confidence, and 7-way distribution.
   - Requires explicit user consent before persisting numerical mood records.
2. **AI Mood Companion (`/companion`)**
   - Supportive, non-clinical conversational interface aware of recent check-in cues and user preferences.
3. **Personalized Music (`/music`) & Activities (`/activities`)**
   - Music recommendations with live iTunes Search API 30-second licensed previews (when reachable) and curated fallback catalog with Spotify search links.
   - Bite-sized wellness activities with completion tracking.
4. **Mood History (`/history`) & Analytics (`/analytics`)**
   - Calendar view, search/filtering, side-by-side comparison, 7-day & 30-day trends, and expression distributions.
5. **Profile & Data Sovereignty (`/profile`)**
   - Preferences, notification toggles, privacy settings, full JSON data export, history deletion, and account deletion.

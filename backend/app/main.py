from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import activities, analytics, auth, companion, emotion, profile, recommendations
from app.core.config import get_settings

settings = get_settings()

app = FastAPI(
    title="MoodMirror AI API",
    description=(
        "Emotion-aware AI wellness companion REST API featuring OpenCV + DeepFace facial expression "
        "estimation, consent-based mood history, personalized music and activity recommendations, "
        "analytics, and an empathetic AI companion."
    ),
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/api")
app.include_router(emotion.router, prefix="/api")
app.include_router(companion.router, prefix="/api")
app.include_router(recommendations.router, prefix="/api")
app.include_router(activities.router, prefix="/api")
app.include_router(analytics.router, prefix="/api")
app.include_router(profile.router, prefix="/api")


@app.get("/api/health", tags=["Health"])
def health_check():
    llm_configured = bool(settings.OPENAI_API_KEY or settings.GEMINI_API_KEY)
    return {
        "status": "ok",
        "app": settings.APP_NAME,
        "ai_mode": "llm" if llm_configured else "fallback",
        "privacy": "webcam_frames_never_stored_by_default",
    }

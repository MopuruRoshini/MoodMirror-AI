from datetime import datetime, timezone
from fastapi import APIRouter, Depends, status
from fastapi.responses import JSONResponse
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.database.session import get_db
from app.models.models import Activity, ChatMessage, MoodRecord, MusicRecommendation, User
from app.schemas.schemas import UserProfileResponse, UserProfileUpdate

router = APIRouter(prefix="/profile", tags=["Profile & Privacy"])


@router.get("", response_model=UserProfileResponse)
def get_profile(current_user: User = Depends(get_current_user)):
    return UserProfileResponse.model_validate(current_user)


@router.put("", response_model=UserProfileResponse)
def update_profile(
    payload: UserProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.name is not None:
        current_user.name = payload.name.strip()
    if payload.avatar_url is not None:
        current_user.avatar_url = payload.avatar_url.strip() or None
    if payload.bio is not None:
        current_user.bio = payload.bio.strip() or None
    if payload.preferences is not None:
        merged_prefs = dict(current_user.preferences or {})
        merged_prefs.update(payload.preferences)
        current_user.preferences = merged_prefs
    if payload.notification_settings is not None:
        merged_notif = dict(current_user.notification_settings or {})
        merged_notif.update(payload.notification_settings)
        current_user.notification_settings = merged_notif
    if payload.privacy_settings is not None:
        merged_priv = dict(current_user.privacy_settings or {})
        merged_priv.update(payload.privacy_settings)
        current_user.privacy_settings = merged_priv

    db.commit()
    db.refresh(current_user)
    return UserProfileResponse.model_validate(current_user)


@router.get("/export")
def export_user_data(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    moods = (
        db.query(MoodRecord)
        .filter(MoodRecord.user_id == current_user.id)
        .order_by(desc(MoodRecord.recorded_at))
        .all()
    )
    activities = (
        db.query(Activity)
        .filter(Activity.user_id == current_user.id)
        .order_by(desc(Activity.completed_at))
        .all()
    )
    music = (
        db.query(MusicRecommendation)
        .filter(MusicRecommendation.user_id == current_user.id)
        .order_by(desc(MusicRecommendation.recommended_at))
        .all()
    )
    chats = (
        db.query(ChatMessage)
        .filter(ChatMessage.user_id == current_user.id)
        .order_by(ChatMessage.created_at)
        .all()
    )

    export_payload = {
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "user": {
            "id": current_user.id,
            "name": current_user.name,
            "email": current_user.email,
            "bio": current_user.bio,
            "preferences": current_user.preferences,
            "notification_settings": current_user.notification_settings,
            "privacy_settings": current_user.privacy_settings,
            "created_at": current_user.created_at.isoformat(),
        },
        "mood_records": [
            {
                "id": m.id,
                "expression": m.expression,
                "confidence": m.confidence,
                "expression_distribution": m.expression_distribution,
                "mood_score": m.mood_score,
                "source": m.source,
                "recorded_at": m.recorded_at.isoformat(),
                "optional_user_feedback": m.optional_user_feedback,
            }
            for m in moods
        ],
        "completed_activities": [
            {
                "id": a.id,
                "activity_name": a.activity_name,
                "category": a.category,
                "duration": a.duration,
                "suggested_mood": a.suggested_mood,
                "completed_at": a.completed_at.isoformat() if a.completed_at else None,
            }
            for a in activities
        ],
        "music_interactions": [
            {
                "id": t.id,
                "song_title": t.song_title,
                "artist": t.artist,
                "mood_category": t.mood_category,
                "interaction_type": t.interaction_type,
                "recommended_at": t.recommended_at.isoformat(),
            }
            for t in music
        ],
        "companion_messages": [
            {
                "id": c.id,
                "role": c.role,
                "message": c.message,
                "mood_context": c.mood_context,
                "created_at": c.created_at.isoformat(),
            }
            for c in chats
        ],
    }
    return JSONResponse(content=export_payload)


@router.delete("", status_code=status.HTTP_200_OK)
def delete_account(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db.delete(current_user)
    db.commit()
    return {"message": "Your account and all associated records have been permanently deleted."}

from typing import List, Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.database.session import get_db
from app.models.models import MoodRecord, MusicRecommendation, User
from app.schemas.schemas import (
    ActivityRecommendationsResponse,
    ActivitySuggestionItem,
    MusicHistoryItem,
    MusicInteractionRequest,
    MusicRecommendationsResponse,
    MusicTrackItem,
)
from app.services.recommendations import (
    ALLOWED_LANGUAGES,
    CURATED_MUSIC_CATALOG,
    MUSIC_CATEGORIES,
    fetch_music_recommendations,
    recommend_activities,
)

router = APIRouter(prefix="/recommendations", tags=["Recommendations"])


def _extract_language(genre: Optional[str]) -> Optional[str]:
    if not genre:
        return None
    lower = genre.lower()
    for lang in ALLOWED_LANGUAGES:
        if lower.startswith(lang.lower()) or lang.lower() in lower:
            return lang
    return None


@router.get("/music", response_model=MusicRecommendationsResponse)
async def get_music_recommendations(
    category: Optional[str] = Query(None),
    expression: Optional[str] = Query(None),
    language: Optional[str] = Query(None),
    q: Optional[str] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    detected_expr = expression
    if not detected_expr:
        latest = (
            db.query(MoodRecord)
            .filter(MoodRecord.user_id == current_user.id)
            .order_by(desc(MoodRecord.recorded_at))
            .first()
        )
        if latest:
            detected_expr = latest.expression

    target_cat, lang_label, tracks, source_note = await fetch_music_recommendations(
        category=category,
        detected_expression=detected_expr,
        language=language,
        search_query=q,
    )

    return MusicRecommendationsResponse(
        mood_category=target_cat,
        detected_expression=detected_expr,
        language_filter=lang_label,
        search_query=q.strip() if q and q.strip() else None,
        tracks=[MusicTrackItem(**t) for t in tracks],
        source_note=source_note,
    )


@router.post("/music/interact")
def log_music_interaction(
    payload: MusicInteractionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    genre_val = payload.genre or ""
    if payload.language and payload.language.lower() not in genre_val.lower():
        genre_val = f"{payload.language} · {genre_val}" if genre_val else payload.language

    rec = MusicRecommendation(
        user_id=current_user.id,
        song_title=payload.song_title,
        artist=payload.artist,
        album_art=payload.album_art,
        genre=genre_val[:80] if genre_val else None,
        mood_category=payload.mood_category,
        preview_url=payload.preview_url,
        external_url=payload.external_url,
        interaction_type=payload.interaction_type,
    )
    db.add(rec)
    db.commit()
    db.refresh(rec)
    return {"message": "Music interaction recorded.", "id": rec.id}


@router.get("/music/history", response_model=List[MusicHistoryItem])
def get_music_history(
    limit: int = Query(12, ge=1, le=50),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(MusicRecommendation)
        .filter(MusicRecommendation.user_id == current_user.id)
        .order_by(desc(MusicRecommendation.recommended_at))
        .limit(limit)
        .all()
    )
    items: List[MusicHistoryItem] = []
    for row in rows:
        item = MusicHistoryItem.model_validate(row)
        item.language = _extract_language(row.genre)
        items.append(item)
    return items


@router.get("/music/categories")
def get_music_categories():
    return [
        {
            "name": cat,
            "curated_count": sum(
                len(CURATED_MUSIC_CATALOG.get(cat, {}).get(lang, []))
                for lang in ALLOWED_LANGUAGES
            ),
            "languages": {
                lang: len(CURATED_MUSIC_CATALOG.get(cat, {}).get(lang, []))
                for lang in ALLOWED_LANGUAGES
            },
        }
        for cat in MUSIC_CATEGORIES
    ]


@router.get("/activities", response_model=ActivityRecommendationsResponse)
def get_activity_recommendations(
    mood: Optional[str] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    target_mood = mood
    if not target_mood:
        latest = (
            db.query(MoodRecord)
            .filter(MoodRecord.user_id == current_user.id)
            .order_by(desc(MoodRecord.recorded_at))
            .first()
        )
        target_mood = latest.expression if latest else "Neutral"

    preferred_cats = (current_user.preferences or {}).get("preferred_activities", [])
    activities = recommend_activities(target_mood=target_mood, preferred_categories=preferred_cats)

    return ActivityRecommendationsResponse(
        target_mood=target_mood,
        ai_mode="personalized-engine",
        activities=[ActivitySuggestionItem(**a) for a in activities],
    )

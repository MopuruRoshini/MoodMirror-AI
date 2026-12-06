from typing import List

from fastapi import APIRouter, Depends
from sqlalchemy import asc, desc
from sqlalchemy.orm import Session

from app.ai.companion import generate_companion_reply, generate_motivational_message
from app.core.security import get_current_user
from app.database.session import get_db
from app.emotion.analyzer import DISCLAIMER_TEXT
from app.models.models import ChatMessage, MoodRecord, User
from app.schemas.schemas import (
    CompanionChatRequest,
    CompanionChatResponse,
    CompanionMessageResponse,
)

router = APIRouter(prefix="/companion", tags=["AI Companion"])


@router.post("/chat", response_model=CompanionChatResponse)
async def chat_with_companion(
    payload: CompanionChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    latest_mood = (
        db.query(MoodRecord)
        .filter(MoodRecord.user_id == current_user.id)
        .order_by(desc(MoodRecord.recorded_at))
        .first()
    )

    recent_msgs = (
        db.query(ChatMessage)
        .filter(ChatMessage.user_id == current_user.id)
        .order_by(desc(ChatMessage.created_at))
        .limit(10)
        .all()
    )
    history = [
        {"role": m.role, "content": m.message}
        for m in reversed(recent_msgs)
    ]

    share_context = bool((current_user.privacy_settings or {}).get("share_context_with_companion", True))
    mood_context = payload.selected_mood or (latest_mood.expression if latest_mood else None)

    user_msg = ChatMessage(
        user_id=current_user.id,
        role="user",
        message=payload.message.strip(),
        mood_context=mood_context,
    )
    db.add(user_msg)
    db.flush()

    reply_text, suggested_actions, ai_mode = await generate_companion_reply(
        user_message=payload.message.strip(),
        user_name=current_user.name,
        history=history,
        latest_expression=latest_mood.expression if latest_mood else None,
        confidence=latest_mood.confidence if latest_mood else None,
        selected_mood=payload.selected_mood,
        preferences=current_user.preferences or {},
        share_context=share_context,
    )

    assistant_msg = ChatMessage(
        user_id=current_user.id,
        role="assistant",
        message=reply_text,
        mood_context=mood_context,
        ai_mode=ai_mode,
    )
    db.add(assistant_msg)
    db.commit()
    db.refresh(user_msg)
    db.refresh(assistant_msg)

    return CompanionChatResponse(
        user_message=CompanionMessageResponse.model_validate(user_msg),
        assistant_message=CompanionMessageResponse.model_validate(assistant_msg),
        suggested_actions=suggested_actions,
        ai_mode=ai_mode,
        disclaimer=DISCLAIMER_TEXT,
    )


@router.get("/history", response_model=List[CompanionMessageResponse])
def get_chat_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    msgs = (
        db.query(ChatMessage)
        .filter(ChatMessage.user_id == current_user.id)
        .order_by(asc(ChatMessage.created_at))
        .limit(200)
        .all()
    )
    return [CompanionMessageResponse.model_validate(m) for m in msgs]


@router.delete("/history")
def clear_chat_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    deleted = (
        db.query(ChatMessage)
        .filter(ChatMessage.user_id == current_user.id)
        .delete(synchronize_session=False)
    )
    db.commit()
    return {"message": "Conversation history cleared.", "deleted_count": deleted}


@router.get("/motivation")
async def get_motivation(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    latest_mood = (
        db.query(MoodRecord)
        .filter(MoodRecord.user_id == current_user.id)
        .order_by(desc(MoodRecord.recorded_at))
        .first()
    )
    expr = latest_mood.expression if latest_mood else "Neutral"
    conf = latest_mood.confidence if latest_mood else 75.0
    message, ai_mode = await generate_motivational_message(
        expression=expr,
        confidence=conf,
        user_name=current_user.name,
        preferences=current_user.preferences or {},
    )
    return {
        "expression": expr,
        "message": message,
        "ai_mode": ai_mode,
        "disclaimer": DISCLAIMER_TEXT,
    }

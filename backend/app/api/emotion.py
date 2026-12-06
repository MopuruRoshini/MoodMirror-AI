from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.ai.companion import generate_motivational_message
from app.core.security import get_current_user
from app.database.session import get_db
from app.emotion.analyzer import analyze_facial_expression
from app.models.models import MoodRecord, User
from app.schemas.schemas import (
    EmotionAnalysisResponse,
    EmotionAnalyzeRequest,
    FaceBoundingBox,
    ImageQualityReport,
    MoodRecordResponse,
)

router = APIRouter(prefix="/emotion", tags=["Emotion Analysis"])


@router.post("/analyze", response_model=EmotionAnalysisResponse)
async def analyze_emotion(
    payload: EmotionAnalyzeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    is_self_reported = bool(
        payload.manual_expression and not payload.image_base64 and not payload.frames_base64
    )
    try:
        result = analyze_facial_expression(
            image_base64=payload.image_base64,
            frames_base64=payload.frames_base64,
            manual_expression=payload.manual_expression,
            is_self_reported=is_self_reported,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Expression analysis failed: {exc}",
        )

    motivational_msg, _ = await generate_motivational_message(
        expression=result["expression"],
        confidence=result["confidence"],
        user_name=current_user.name,
        preferences=current_user.preferences or {},
    )

    saved_id: Optional[int] = None
    saved = False
    now = datetime.now(timezone.utc)

    # Save only when explicit consent is granted AND either valid face frames passed quality gate or self-reported mood submitted
    valid_webcam = result["face_detected"] and result["valid_frames_analyzed"] > 0
    should_persist = payload.save_record and (valid_webcam or is_self_reported)

    if should_persist:
        source_tag = (
            payload.source_override
            or ("self_reported" if is_self_reported else "webcam_temporal")
        )
        record = MoodRecord(
            user_id=current_user.id,
            expression=result["expression"],
            confidence=result["confidence"],
            expression_distribution=result["expression_distribution"],
            mood_score=result["mood_score"],
            source=source_tag,
            consent_granted=True,
            recorded_at=now,
            optional_user_feedback=payload.optional_user_feedback,
        )
        db.add(record)
        db.commit()
        db.refresh(record)
        saved_id = record.id
        saved = True
        now = record.recorded_at

    return EmotionAnalysisResponse(
        id=saved_id,
        saved=saved,
        face_detected=result["face_detected"],
        face_count=result["face_count"],
        bounding_boxes=[FaceBoundingBox(**b) for b in result["bounding_boxes"]],
        expression=result["expression"],
        confidence=result["confidence"],
        expression_distribution=result["expression_distribution"],
        mood_score=result["mood_score"],
        motivational_message=motivational_msg,
        disclaimer=result["disclaimer"],
        analysis_engine=result["analysis_engine"],
        frames_submitted=result["frames_submitted"],
        valid_frames_analyzed=result["valid_frames_analyzed"],
        rejected_frames=result["rejected_frames"],
        quality_status=result["quality_status"],
        quality_report=ImageQualityReport(**result["quality_report"])
        if result.get("quality_report")
        else None,
        reliability=result["reliability"],
        frame_consistency=result.get("frame_consistency"),
        is_self_reported=result.get("is_self_reported", False),
        recorded_at=now,
    )


@router.get("/history", response_model=List[MoodRecordResponse])
def get_emotion_history(
    expression: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    limit: int = Query(100, ge=1, le=500),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(MoodRecord).filter(MoodRecord.user_id == current_user.id)
    if expression and expression.lower() != "all":
        query = query.filter(MoodRecord.expression.ilike(expression.strip()))
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            (MoodRecord.expression.ilike(term))
            | (MoodRecord.optional_user_feedback.ilike(term))
        )
    records = query.order_by(desc(MoodRecord.recorded_at)).limit(limit).all()
    return [MoodRecordResponse.model_validate(r) for r in records]


@router.get("/latest", response_model=Optional[MoodRecordResponse])
def get_latest_emotion(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    latest = (
        db.query(MoodRecord)
        .filter(MoodRecord.user_id == current_user.id)
        .order_by(desc(MoodRecord.recorded_at))
        .first()
    )
    if not latest:
        return None
    return MoodRecordResponse.model_validate(latest)


@router.delete("/history/{record_id}", status_code=status.HTTP_200_OK)
def delete_emotion_record(
    record_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    record = (
        db.query(MoodRecord)
        .filter(MoodRecord.id == record_id, MoodRecord.user_id == current_user.id)
        .first()
    )
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Mood record not found.")
    db.delete(record)
    db.commit()
    return {"message": "Mood record deleted.", "id": record_id}


@router.delete("/history", status_code=status.HTTP_200_OK)
def clear_all_emotion_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    deleted_count = (
        db.query(MoodRecord)
        .filter(MoodRecord.user_id == current_user.id)
        .delete(synchronize_session=False)
    )
    db.commit()
    return {"message": "All mood history deleted.", "deleted_count": deleted_count}

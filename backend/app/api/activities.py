from datetime import datetime, timezone
from typing import List

from fastapi import APIRouter, Depends, status
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.database.session import get_db
from app.models.models import Activity, User
from app.schemas.schemas import ActivityCompleteRequest, ActivityHistoryResponse

router = APIRouter(prefix="/activities", tags=["Activities"])


@router.post("/complete", response_model=ActivityHistoryResponse, status_code=status.HTTP_201_CREATED)
def complete_activity(
    payload: ActivityCompleteRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    activity = Activity(
        user_id=current_user.id,
        activity_name=payload.activity_name.strip(),
        description=payload.description,
        category=payload.category.strip(),
        duration=payload.duration.strip(),
        suggested_mood=payload.suggested_mood,
        completed=True,
        completed_at=datetime.now(timezone.utc),
    )
    db.add(activity)
    db.commit()
    db.refresh(activity)
    return ActivityHistoryResponse.model_validate(activity)


@router.get("/history", response_model=List[ActivityHistoryResponse])
def get_activity_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    items = (
        db.query(Activity)
        .filter(Activity.user_id == current_user.id)
        .order_by(desc(Activity.completed_at))
        .limit(100)
        .all()
    )
    return [ActivityHistoryResponse.model_validate(item) for item in items]

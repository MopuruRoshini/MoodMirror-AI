from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from typing import Dict, List

from fastapi import APIRouter, Depends
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.database.session import get_db
from app.models.models import Activity, MoodRecord, MusicRecommendation, User
from app.schemas.schemas import AnalyticsSummaryResponse, ExpressionCount, TrendPoint

router = APIRouter(prefix="/analytics", tags=["Analytics"])


def _build_trend_points(records: List[MoodRecord], days: int) -> List[TrendPoint]:
    now = datetime.now(timezone.utc)
    start_date = (now - timedelta(days=days - 1)).date()

    by_day: Dict[str, List[MoodRecord]] = defaultdict(list)
    for rec in records:
        rec_date = rec.recorded_at.astimezone(timezone.utc).date()
        if rec_date >= start_date:
            by_day[rec_date.isoformat()].append(rec)

    points: List[TrendPoint] = []
    for offset in range(days):
        d = start_date + timedelta(days=offset)
        key = d.isoformat()
        day_recs = by_day.get(key, [])
        if day_recs:
            avg_score = round(sum(r.mood_score for r in day_recs) / len(day_recs), 1)
            dom = Counter(r.expression for r in day_recs).most_common(1)[0][0]
        else:
            avg_score = 0.0
            dom = None
        label = d.strftime("%a") if days <= 7 else d.strftime("%b %d")
        points.append(
            TrendPoint(
                label=label,
                date=key,
                average_score=avg_score,
                check_ins=len(day_recs),
                dominant_expression=dom,
            )
        )
    return points


@router.get("/weekly", response_model=List[TrendPoint])
def get_weekly_analytics(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    since = datetime.now(timezone.utc) - timedelta(days=7)
    records = (
        db.query(MoodRecord)
        .filter(MoodRecord.user_id == current_user.id, MoodRecord.recorded_at >= since)
        .all()
    )
    return _build_trend_points(records, days=7)


@router.get("/monthly", response_model=List[TrendPoint])
def get_monthly_analytics(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    since = datetime.now(timezone.utc) - timedelta(days=30)
    records = (
        db.query(MoodRecord)
        .filter(MoodRecord.user_id == current_user.id, MoodRecord.recorded_at >= since)
        .all()
    )
    return _build_trend_points(records, days=30)


@router.get("/summary", response_model=AnalyticsSummaryResponse)
def get_analytics_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    records = (
        db.query(MoodRecord)
        .filter(MoodRecord.user_id == current_user.id)
        .order_by(desc(MoodRecord.recorded_at))
        .all()
    )
    activities_completed = (
        db.query(Activity)
        .filter(Activity.user_id == current_user.id, Activity.completed.is_(True))
        .count()
    )
    music_interactions = (
        db.query(MusicRecommendation)
        .filter(MusicRecommendation.user_id == current_user.id)
        .count()
    )

    total = len(records)
    if total == 0:
        return AnalyticsSummaryResponse(
            total_check_ins=0,
            most_frequent_expression=None,
            average_mood_score=0.0,
            today_mood_score=None,
            latest_expression=None,
            latest_confidence=None,
            activities_completed=activities_completed,
            music_interactions=music_interactions,
            expression_distribution=[],
            insight_note=(
                "No mood check-ins saved yet. Use the Live Emotion Detection Studio to analyze an expression "
                "and save your first check-in with explicit consent."
            ),
        )

    counts = Counter(r.expression for r in records)
    most_freq = counts.most_common(1)[0][0]
    avg_score = round(sum(r.mood_score for r in records) / total, 1)

    today_utc = datetime.now(timezone.utc).date()
    today_recs = [r for r in records if r.recorded_at.astimezone(timezone.utc).date() == today_utc]
    today_score = int(round(sum(r.mood_score for r in today_recs) / len(today_recs))) if today_recs else None

    dist = [
        ExpressionCount(
            expression=expr,
            count=cnt,
            percentage=round((cnt / total) * 100.0, 1),
        )
        for expr, cnt in counts.most_common()
    ]

    latest = records[0]
    insight = (
        f"Across {total} saved check-in{'s' if total != 1 else ''}, '{most_freq}' was the most frequently "
        f"estimated expression. Remember that facial expression cues are approximate snapshots rather than "
        f"definitive measures of inner emotional health."
    )

    return AnalyticsSummaryResponse(
        total_check_ins=total,
        most_frequent_expression=most_freq,
        average_mood_score=avg_score,
        today_mood_score=today_score,
        latest_expression=latest.expression,
        latest_confidence=latest.confidence,
        activities_completed=activities_completed,
        music_interactions=music_interactions,
        expression_distribution=dist,
        insight_note=insight,
    )

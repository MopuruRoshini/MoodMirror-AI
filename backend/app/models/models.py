from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Index, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.session import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    avatar_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    bio: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    preferences: Mapped[Dict[str, Any]] = mapped_column(
        JSON,
        default=lambda: {
            "preferred_music_genres": ["Ambient", "Lo-Fi", "Acoustic"],
            "preferred_activities": ["Mindfulness", "Movement", "Reflection"],
            "theme_accent": "violet-cyan",
            "companion_tone": "warm-supportive",
        },
        nullable=False,
    )
    notification_settings: Mapped[Dict[str, Any]] = mapped_column(
        JSON,
        default=lambda: {
            "daily_checkin_reminder": True,
            "weekly_summary_email": False,
            "gentle_break_nudges": True,
        },
        nullable=False,
    )
    privacy_settings: Mapped[Dict[str, Any]] = mapped_column(
        JSON,
        default=lambda: {
            "require_save_consent": True,
            "never_store_images": True,
            "share_context_with_companion": True,
        },
        nullable=False,
    )
    reset_token_hash: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)
    reset_token_expires_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    mood_records: Mapped[List["MoodRecord"]] = relationship(
        "MoodRecord", back_populates="user", cascade="all, delete-orphan"
    )
    activities: Mapped[List["Activity"]] = relationship(
        "Activity", back_populates="user", cascade="all, delete-orphan"
    )
    music_recommendations: Mapped[List["MusicRecommendation"]] = relationship(
        "MusicRecommendation", back_populates="user", cascade="all, delete-orphan"
    )
    chat_messages: Mapped[List["ChatMessage"]] = relationship(
        "ChatMessage", back_populates="user", cascade="all, delete-orphan"
    )


class MoodRecord(Base):
    __tablename__ = "mood_records"
    __table_args__ = (
        Index("ix_mood_records_user_recorded", "user_id", "recorded_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    expression: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    confidence: Mapped[float] = mapped_column(Float, nullable=False)
    expression_distribution: Mapped[Dict[str, float]] = mapped_column(JSON, nullable=False)
    mood_score: Mapped[int] = mapped_column(Integer, nullable=False, default=70)
    source: Mapped[str] = mapped_column(String(30), nullable=False, default="webcam")
    consent_granted: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)
    optional_user_feedback: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    user: Mapped["User"] = relationship("User", back_populates="mood_records")


class Activity(Base):
    __tablename__ = "activities"
    __table_args__ = (
        Index("ix_activities_user_completed", "user_id", "completed_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    activity_name: Mapped[str] = mapped_column(String(160), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    category: Mapped[str] = mapped_column(String(80), nullable=False)
    duration: Mapped[str] = mapped_column(String(40), nullable=False)
    suggested_mood: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)
    completed: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=True)

    user: Mapped["User"] = relationship("User", back_populates="activities")


class MusicRecommendation(Base):
    __tablename__ = "music_recommendations"
    __table_args__ = (
        Index("ix_music_user_recommended", "user_id", "recommended_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    song_title: Mapped[str] = mapped_column(String(200), nullable=False)
    artist: Mapped[str] = mapped_column(String(160), nullable=False)
    album_art: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    genre: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    mood_category: Mapped[str] = mapped_column(String(60), nullable=False, index=True)
    preview_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    external_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    interaction_type: Mapped[str] = mapped_column(String(40), nullable=False, default="recommended")
    recommended_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    user: Mapped["User"] = relationship("User", back_populates="music_recommendations")


class ChatMessage(Base):
    __tablename__ = "chat_messages"
    __table_args__ = (
        Index("ix_chat_user_created", "user_id", "created_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    role: Mapped[str] = mapped_column(String(20), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    mood_context: Mapped[Optional[str]] = mapped_column(String(60), nullable=True)
    ai_mode: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    user: Mapped["User"] = relationship("User", back_populates="chat_messages")

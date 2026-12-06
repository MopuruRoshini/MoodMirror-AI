from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, EmailStr, Field, field_validator


# --- Auth & User Schemas ---

class UserRegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)

    @field_validator("name")
    @classmethod
    def clean_name(cls, v: str) -> str:
        return v.strip()


class UserLoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    reset_token: str = Field(..., min_length=10)
    new_password: str = Field(..., min_length=8, max_length=128)


class UserProfileResponse(BaseModel):
    id: int
    name: str
    email: EmailStr
    avatar_url: Optional[str] = None
    bio: Optional[str] = None
    preferences: Dict[str, Any]
    notification_settings: Dict[str, Any]
    privacy_settings: Dict[str, Any]
    created_at: datetime

    model_config = {"from_attributes": True}


class UserProfileUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=120)
    avatar_url: Optional[str] = Field(None, max_length=100000)
    bio: Optional[str] = Field(None, max_length=500)
    preferences: Optional[Dict[str, Any]] = None
    notification_settings: Optional[Dict[str, Any]] = None
    privacy_settings: Optional[Dict[str, Any]] = None


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserProfileResponse


# --- Emotion Analysis Schemas ---

class FaceBoundingBox(BaseModel):
    x: int
    y: int
    w: int
    h: int


class ImageQualityReport(BaseModel):
    passed: bool
    status: str  # "Good" | "Fair" | "Poor"
    brightness: float
    contrast: float
    sharpness: float
    face_width: int
    face_height: int
    issues: List[str] = []


class EmotionAnalyzeRequest(BaseModel):
    image_base64: Optional[str] = Field(
        None,
        description="Single base64 encoded JPEG/PNG webcam frame processed in-memory only; never stored.",
    )
    frames_base64: Optional[List[str]] = Field(
        None,
        max_length=12,
        description="Multiple sampled base64 webcam frames over a short window for temporal smoothing.",
    )
    manual_expression: Optional[str] = Field(
        None,
        description="Optional manual or user-corrected expression when user checks in or overrides AI estimate.",
    )
    save_record: bool = Field(
        False,
        description="Explicit user consent flag to persist this mood record in history.",
    )
    source_override: Optional[str] = Field(
        None,
        description="Optional source tag such as 'user_corrected' when user corrects an AI estimate.",
    )
    optional_user_feedback: Optional[str] = Field(None, max_length=1000)


class EmotionAnalysisResponse(BaseModel):
    id: Optional[int] = None
    saved: bool
    face_detected: bool
    face_count: int
    bounding_boxes: List[FaceBoundingBox]
    expression: str
    confidence: float
    expression_distribution: Dict[str, float]
    mood_score: int
    motivational_message: str
    disclaimer: str
    analysis_engine: str
    frames_submitted: int = 1
    valid_frames_analyzed: int = 0
    rejected_frames: int = 0
    quality_status: str = "Unknown"
    quality_report: Optional[ImageQualityReport] = None
    reliability: str = "Low"  # "High" | "Moderate" | "Low" | "Self-Reported"
    frame_consistency: Optional[float] = None
    is_self_reported: bool = False
    recorded_at: datetime


class MoodRecordResponse(BaseModel):
    id: int
    user_id: int
    expression: str
    confidence: float
    expression_distribution: Dict[str, float]
    mood_score: int
    source: str
    consent_granted: bool
    recorded_at: datetime
    optional_user_feedback: Optional[str] = None

    model_config = {"from_attributes": True}


# --- AI Companion Schemas ---

class CompanionChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    selected_mood: Optional[str] = Field(None, max_length=40)


class CompanionMessageResponse(BaseModel):
    id: int
    role: str
    message: str
    mood_context: Optional[str] = None
    ai_mode: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class CompanionChatResponse(BaseModel):
    user_message: CompanionMessageResponse
    assistant_message: CompanionMessageResponse
    suggested_actions: List[str]
    ai_mode: str
    disclaimer: str


# --- Recommendations & Activities Schemas ---

class MusicTrackItem(BaseModel):
    id: Optional[int] = None
    song_title: str
    artist: str
    album_name: Optional[str] = None
    album_art: Optional[str] = None
    language: str
    genre: str
    mood_category: str
    preview_url: Optional[str] = None
    external_url: str
    source: str


class MusicRecommendationsResponse(BaseModel):
    mood_category: str
    detected_expression: Optional[str] = None
    language_filter: str = "All Languages"
    search_query: Optional[str] = None
    tracks: List[MusicTrackItem]
    source_note: str


class MusicInteractionRequest(BaseModel):
    song_title: str = Field(..., max_length=200)
    artist: str = Field(..., max_length=160)
    album_name: Optional[str] = Field(None, max_length=200)
    album_art: Optional[str] = None
    language: Optional[str] = Field(None, max_length=40)
    genre: Optional[str] = Field(None, max_length=80)
    mood_category: str = Field(..., max_length=60)
    preview_url: Optional[str] = None
    external_url: Optional[str] = None
    interaction_type: str = Field("played_preview", max_length=40)


class MusicHistoryItem(BaseModel):
    id: int
    song_title: str
    artist: str
    album_art: Optional[str] = None
    language: Optional[str] = None
    genre: Optional[str] = None
    mood_category: str
    preview_url: Optional[str] = None
    external_url: Optional[str] = None
    interaction_type: str
    recommended_at: datetime

    model_config = {"from_attributes": True}


class ActivitySuggestionItem(BaseModel):
    title: str
    description: str
    duration: str
    category: str
    suggested_mood: str


class ActivityRecommendationsResponse(BaseModel):
    target_mood: str
    ai_mode: str
    activities: List[ActivitySuggestionItem]


class ActivityCompleteRequest(BaseModel):
    activity_name: str = Field(..., min_length=2, max_length=160)
    description: Optional[str] = Field(None, max_length=500)
    category: str = Field(..., min_length=2, max_length=80)
    duration: str = Field(..., min_length=2, max_length=40)
    suggested_mood: Optional[str] = Field(None, max_length=40)


class ActivityHistoryResponse(BaseModel):
    id: int
    user_id: int
    activity_name: str
    description: Optional[str] = None
    category: str
    duration: str
    suggested_mood: Optional[str] = None
    completed: bool
    completed_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


# --- Analytics Schemas ---

class TrendPoint(BaseModel):
    label: str
    date: str
    average_score: float
    check_ins: int
    dominant_expression: Optional[str] = None


class ExpressionCount(BaseModel):
    expression: str
    count: int
    percentage: float


class AnalyticsSummaryResponse(BaseModel):
    total_check_ins: int
    most_frequent_expression: Optional[str] = None
    average_mood_score: float
    today_mood_score: Optional[int] = None
    latest_expression: Optional[str] = None
    latest_confidence: Optional[float] = None
    activities_completed: int
    music_interactions: int
    expression_distribution: List[ExpressionCount]
    insight_note: str

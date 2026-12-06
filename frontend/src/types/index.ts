export type ExpressionType =
  | "Happy"
  | "Sad"
  | "Angry"
  | "Fearful"
  | "Surprised"
  | "Disgusted"
  | "Neutral";

export interface UserPreferences {
  preferred_music_genres?: string[];
  preferred_activities?: string[];
  theme_accent?: string;
  companion_tone?: string;
}

export interface NotificationSettings {
  daily_checkin_reminder?: boolean;
  weekly_summary_email?: boolean;
  gentle_break_nudges?: boolean;
}

export interface PrivacySettings {
  require_save_consent?: boolean;
  never_store_images?: boolean;
  share_context_with_companion?: boolean;
}

export interface UserProfile {
  id: number;
  name: string;
  email: string;
  avatar_url?: string | null;
  bio?: string | null;
  preferences: UserPreferences;
  notification_settings: NotificationSettings;
  privacy_settings: PrivacySettings;
  created_at: string;
}

export interface FaceBoundingBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ImageQualityReport {
  passed: boolean;
  status: string;
  brightness: number;
  contrast: number;
  sharpness: number;
  face_width: number;
  face_height: number;
  issues: string[];
}

export interface EmotionAnalysisResult {
  id?: number | null;
  saved: boolean;
  face_detected: boolean;
  face_count: number;
  bounding_boxes: FaceBoundingBox[];
  expression: ExpressionType | string;
  confidence: number;
  expression_distribution: Record<string, number>;
  mood_score: number;
  motivational_message: string;
  disclaimer: string;
  analysis_engine: string;
  frames_submitted: number;
  valid_frames_analyzed: number;
  rejected_frames: number;
  quality_status: string;
  quality_report?: ImageQualityReport | null;
  reliability: string;
  frame_consistency?: number | null;
  is_self_reported: boolean;
  recorded_at: string;
}

export interface MoodRecord {
  id: number;
  user_id: number;
  expression: string;
  confidence: number;
  expression_distribution: Record<string, number>;
  mood_score: number;
  source: string;
  consent_granted: boolean;
  recorded_at: string;
  optional_user_feedback?: string | null;
}

export interface ChatMessage {
  id: number;
  role: "user" | "assistant";
  message: string;
  mood_context?: string | null;
  ai_mode?: string | null;
  created_at: string;
}

export interface MusicTrack {
  id?: number | null;
  song_title: string;
  artist: string;
  album_name?: string | null;
  album_art?: string | null;
  language: string;
  genre: string;
  mood_category: string;
  preview_url?: string | null;
  external_url: string;
  source: string;
}

export interface MusicHistoryItem {
  id: number;
  song_title: string;
  artist: string;
  album_art?: string | null;
  language?: string | null;
  genre?: string | null;
  mood_category: string;
  preview_url?: string | null;
  external_url?: string | null;
  interaction_type: string;
  recommended_at: string;
}

export interface MusicCategoryMeta {
  name: string;
  slug: string;
  subtitle: string;
  group: "mood";
  image: string;
  accent: string;
  playlistName: string;
  defaultCount: number;
}

export interface ActivitySuggestion {
  title: string;
  description: string;
  duration: string;
  category: string;
  suggested_mood: string;
}

export interface ActivityRecord {
  id: number;
  user_id: number;
  activity_name: string;
  description?: string | null;
  category: string;
  duration: string;
  suggested_mood?: string | null;
  completed: boolean;
  completed_at?: string | null;
}

export interface TrendPoint {
  label: string;
  date: string;
  average_score: number;
  check_ins: number;
  dominant_expression?: string | null;
}

export interface AnalyticsSummary {
  total_check_ins: number;
  most_frequent_expression?: string | null;
  average_mood_score: number;
  today_mood_score?: number | null;
  latest_expression?: string | null;
  latest_confidence?: number | null;
  activities_completed: number;
  music_interactions: number;
  expression_distribution: { expression: string; count: number; percentage: number }[];
  insight_note: string;
}

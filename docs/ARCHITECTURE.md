# MoodMirror AI Architecture & API Reference

## Database Schema

- `users`: Identity, bcrypt password hash, avatar, bio, JSON preferences, notification settings, privacy settings, password reset token hash/expiry.
- `mood_records`: User foreign key (`CASCADE`), estimated expression, confidence, 7-emotion JSON distribution, derived wellness score, source (`webcam` | `manual`), explicit `consent_granted` flag, `recorded_at`, optional feedback.
- `activities`: Completed wellness activities linked to user with category, duration, suggested mood, and timestamp.
- `music_recommendations`: Logged music interactions (`played_preview` | `opened_external`) for analytics.
- `chat_messages`: Conversational history with role, mood context, and `ai_mode` (`llm:openai`, `llm:gemini`, or `fallback`).

## REST Endpoints

### Authentication
- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/forgot-password`
- `POST /api/auth/reset-password`
- `GET /api/auth/me`

### Emotion Analysis & History
- `POST /api/emotion/analyze`
- `GET /api/emotion/history`
- `GET /api/emotion/latest`
- `DELETE /api/emotion/history/{id}`
- `DELETE /api/emotion/history`

### AI Companion
- `POST /api/companion/chat`
- `GET /api/companion/history`
- `DELETE /api/companion/history`
- `GET /api/companion/motivation`

### Recommendations & Activities
- `GET /api/recommendations/music`
- `POST /api/recommendations/music/interact`
- `GET /api/recommendations/activities`
- `POST /api/activities/complete`
- `GET /api/activities/history`

### Analytics & Profile
- `GET /api/analytics/weekly`
- `GET /api/analytics/monthly`
- `GET /api/analytics/summary`
- `GET /api/profile`
- `PUT /api/profile`
- `GET /api/profile/export`
- `DELETE /api/profile`

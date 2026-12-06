import base64
import uuid

import cv2
import numpy as np
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def _make_blank_jpeg_b64() -> str:
    img = np.zeros((240, 320, 3), dtype=np.uint8)
    _, buf = cv2.imencode(".jpg", img)
    return "data:image/jpeg;base64," + base64.b64encode(buf.tobytes()).decode("utf-8")


def test_health_and_end_to_end_user_flow():
    # 1. Health check
    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

    # 2. Password validation rejection
    weak = client.post(
        "/api/auth/register",
        json={"name": "Test User", "email": "weak@example.com", "password": "password"},
    )
    assert weak.status_code == 400

    # 3. Register new user
    email = f"moodtest_{uuid.uuid4().hex[:8]}@example.com"
    password = "StrongPassword123"
    reg = client.post(
        "/api/auth/register",
        json={"name": "Aria Test", "email": email, "password": password},
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # 4. Login & /me
    login = client.post("/api/auth/login", json={"email": email, "password": password})
    assert login.status_code == 200
    me = client.get("/api/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["email"] == email

    # 5. Forgot & reset password flow
    forgot = client.post("/api/auth/forgot-password", json={"email": email})
    assert forgot.status_code == 200
    reset_tok = forgot.json().get("dev_reset_token")
    if reset_tok:
        reset = client.post(
            "/api/auth/reset-password",
            json={"email": email, "reset_token": reset_tok, "new_password": "NewStrongPassword99"},
        )
        assert reset.status_code == 200
        relogin = client.post(
            "/api/auth/login", json={"email": email, "password": "NewStrongPassword99"}
        )
        assert relogin.status_code == 200
        headers = {"Authorization": f"Bearer {relogin.json()['access_token']}"}

    # 6. Emotion analysis with webcam frame (blank frame -> face_detected False, no crash)
    webcam_res = client.post(
        "/api/emotion/analyze",
        headers=headers,
        json={"image_base64": _make_blank_jpeg_b64(), "save_record": True},
    )
    assert webcam_res.status_code == 200
    assert webcam_res.json()["face_detected"] is False
    assert webcam_res.json()["saved"] is False

    # 7. Manual check-in with consent=False (not saved) vs consent=True (saved)
    no_save = client.post(
        "/api/emotion/analyze",
        headers=headers,
        json={"manual_expression": "Happy", "save_record": False},
    )
    assert no_save.status_code == 200
    assert no_save.json()["saved"] is False

    saved = client.post(
        "/api/emotion/analyze",
        headers=headers,
        json={
            "manual_expression": "Happy",
            "save_record": True,
            "optional_user_feedback": "Feeling calm after morning walk",
        },
    )
    assert saved.status_code == 200
    saved_data = saved.json()
    assert saved_data["saved"] is True
    assert saved_data["expression"] == "Happy"
    record_id = saved_data["id"]

    # 8. History & Latest
    latest = client.get("/api/emotion/latest", headers=headers)
    assert latest.status_code == 200
    assert latest.json()["id"] == record_id

    hist = client.get("/api/emotion/history", headers=headers)
    assert hist.status_code == 200
    assert len(hist.json()) == 1

    # 9. Companion Chat & Motivation
    chat = client.post(
        "/api/companion/chat",
        headers=headers,
        json={"message": "I feel exhausted today."},
    )
    assert chat.status_code == 200
    assert len(chat.json()["assistant_message"]["message"]) > 10

    chat_hist = client.get("/api/companion/history", headers=headers)
    assert chat_hist.status_code == 200
    assert len(chat_hist.json()) == 2

    mot = client.get("/api/companion/motivation", headers=headers)
    assert mot.status_code == 200
    assert "message" in mot.json()

    # 10. Recommendations & Activities
    allowed_langs = {"Telugu", "Hindi", "Tamil"}
    categories_res = client.get("/api/recommendations/music/categories")
    assert categories_res.status_code == 200
    categories_data = categories_res.json()
    assert len(categories_data) == 10
    for cat in categories_data:
        cat_music = client.get("/api/recommendations/music", headers=headers, params={"category": cat["name"]})
        assert cat_music.status_code == 200
        cat_tracks = cat_music.json()["tracks"]
        assert len(cat_tracks) >= 6
        assert {t["language"] for t in cat_tracks} == allowed_langs
        assert all(t.get("album_art") for t in cat_tracks)
        assert all(t.get("album_name") for t in cat_tracks)

    # Strict language filters: Telugu, Hindi, Tamil only; English must be excluded
    for lang in ("Telugu", "Hindi", "Tamil"):
        lang_res = client.get(
            "/api/recommendations/music",
            headers=headers,
            params={"category": "Romantic", "language": lang},
        )
        assert lang_res.status_code == 200
        lang_tracks = lang_res.json()["tracks"]
        assert len(lang_tracks) > 0
        assert all(t["language"] == lang for t in lang_tracks)

    eng_blocked = client.get(
        "/api/recommendations/music",
        headers=headers,
        params={"category": "Happy", "language": "English"},
    )
    assert eng_blocked.status_code == 200
    assert len(eng_blocked.json()["tracks"]) == 0

    # Music search works and excludes non-Telugu/Hindi/Tamil tracks
    search_ok = client.get(
        "/api/recommendations/music",
        headers=headers,
        params={"category": "Romantic", "language": "All Languages", "q": "Sid Sriram"},
    )
    assert search_ok.status_code == 200
    assert len(search_ok.json()["tracks"]) > 0
    assert all(t["language"] in allowed_langs for t in search_ok.json()["tracks"])

    search_eng = client.get(
        "/api/recommendations/music",
        headers=headers,
        params={"category": "Happy", "language": "All Languages", "q": "Ed Sheeran Shape of You"},
    )
    assert search_eng.status_code == 200
    assert len(search_eng.json()["tracks"]) == 0

    music = client.get("/api/recommendations/music", headers=headers)
    assert music.status_code == 200
    assert len(music.json()["tracks"]) > 0

    first_track = music.json()["tracks"][0]
    interact = client.post(
        "/api/recommendations/music/interact",
        headers=headers,
        json={
            "song_title": first_track["song_title"],
            "artist": first_track["artist"],
            "album_name": first_track.get("album_name"),
            "album_art": first_track.get("album_art"),
            "language": first_track["language"],
            "genre": first_track["genre"],
            "mood_category": first_track["mood_category"],
            "preview_url": first_track.get("preview_url"),
            "external_url": first_track.get("external_url"),
            "interaction_type": "opened_external",
        },
    )
    assert interact.status_code == 200

    music_hist = client.get("/api/recommendations/music/history", headers=headers)
    assert music_hist.status_code == 200
    assert len(music_hist.json()) == 1
    assert music_hist.json()[0]["song_title"] == first_track["song_title"]
    assert music_hist.json()[0]["language"] == first_track["language"]

    act_recs = client.get("/api/recommendations/activities", headers=headers)
    assert act_recs.status_code == 200
    first_act = act_recs.json()["activities"][0]

    act_comp = client.post(
        "/api/activities/complete",
        headers=headers,
        json={
            "activity_name": first_act["title"],
            "category": first_act["category"],
            "duration": first_act["duration"],
            "suggested_mood": first_act["suggested_mood"],
        },
    )
    assert act_comp.status_code == 201

    act_hist = client.get("/api/activities/history", headers=headers)
    assert act_hist.status_code == 200
    assert len(act_hist.json()) == 1

    # 11. Analytics
    weekly = client.get("/api/analytics/weekly", headers=headers)
    assert weekly.status_code == 200
    assert len(weekly.json()) == 7

    monthly = client.get("/api/analytics/monthly", headers=headers)
    assert monthly.status_code == 200
    assert len(monthly.json()) == 30

    summary = client.get("/api/analytics/summary", headers=headers)
    assert summary.status_code == 200
    assert summary.json()["total_check_ins"] == 1
    assert summary.json()["activities_completed"] == 1
    assert summary.json()["music_interactions"] == 1

    # 12. Profile update, export, delete mood, delete account
    upd = client.put(
        "/api/profile",
        headers=headers,
        json={"name": "Aria Updated", "bio": "Mindful builder"},
    )
    assert upd.status_code == 200
    assert upd.json()["name"] == "Aria Updated"

    exported = client.get("/api/profile/export", headers=headers)
    assert exported.status_code == 200
    assert len(exported.json()["mood_records"]) == 1

    del_rec = client.delete(f"/api/emotion/history/{record_id}", headers=headers)
    assert del_rec.status_code == 200

    del_acct = client.delete("/api/profile", headers=headers)
    assert del_acct.status_code == 200

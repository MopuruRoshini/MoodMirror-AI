import json
import logging
from typing import Any, Dict, List, Optional, Tuple

import httpx

from app.core.config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()

COMPANION_SYSTEM_PROMPT = """You are MoodMirror AI, an empathetic, warm, non-judgmental AI emotional wellness companion.
Important ethical boundaries:
1. Facial expression analysis is only an approximate visual cue, never a certainty about inner feelings. Always use gentle, non-presumptive language (e.g., "Based on your recent check-in..." or "If you're feeling...").
2. Never claim to diagnose mental health conditions or provide medical/clinical therapy. If someone expresses severe distress or self-harm intent, gently encourage reaching out to a trusted person or professional support hotline.
3. Keep responses concise (2-4 thoughtful sentences), supportive, and practical.
4. Offer 1-2 gentle, actionable suggestions tailored to the user's mood context and preferences when appropriate."""

MOTIVATION_FALLBACKS = {
    "Happy": "That bright energy looks great on you. Savor what is working well today, and consider sharing a moment of gratitude or momentum with someone close to you.",
    "Sad": "Heavy moments are part of being human, and you don't have to rush past them. Be gentle with yourself—one small comforting step, like warm tea or calm music, is plenty right now.",
    "Angry": "Strong frustration often signals that something important to you feels crossed or overloaded. Give yourself sixty seconds of slow breathing before deciding your next move.",
    "Fearful": "When things feel uncertain or tense, grounding yourself in what is right in front of you can help. Focus on one small, controllable step for the next ten minutes.",
    "Surprised": "Unexpected shifts can jolt your focus. Take a steady breath, notice what changed, and give yourself a moment to orient before reacting.",
    "Disgusted": "Feeling averse or drained by something around you is a cue to create space. Step away from the screen or stressor for a few minutes to reset your senses.",
    "Neutral": "A calm, steady baseline is a quiet strength. This is a great space for intentional focus, a glass of water, or a mindful check-in with what you need next.",
}


def _resolve_provider() -> Optional[str]:
    pref = (settings.LLM_PROVIDER or "auto").lower()
    if pref == "openai" and settings.OPENAI_API_KEY:
        return "openai"
    if pref == "gemini" and settings.GEMINI_API_KEY:
        return "gemini"
    if pref == "auto":
        if settings.OPENAI_API_KEY:
            return "openai"
        if settings.GEMINI_API_KEY:
            return "gemini"
    return None


async def _call_openai(messages: List[Dict[str, str]]) -> Optional[str]:
    if not settings.OPENAI_API_KEY:
        return None
    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.post(
                "https://api.openai.com/v1/chat/completions",
                headers={
                    "Authorization": f"Bearer {settings.OPENAI_API_KEY}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": settings.OPENAI_MODEL,
                    "messages": messages,
                    "temperature": 0.7,
                    "max_tokens": 300,
                },
            )
            resp.raise_for_status()
            data = resp.json()
            return data["choices"][0]["message"]["content"].strip()
    except Exception as exc:
        logger.warning("OpenAI call failed, falling back to local engine: %s", exc)
        return None


async def _call_gemini(system_prompt: str, conversation_text: str) -> Optional[str]:
    if not settings.GEMINI_API_KEY:
        return None
    try:
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{settings.GEMINI_MODEL}:generateContent?key={settings.GEMINI_API_KEY}"
        )
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.post(
                url,
                json={
                    "system_instruction": {"parts": [{"text": system_prompt}]},
                    "contents": [{"role": "user", "parts": [{"text": conversation_text}]}],
                    "generationConfig": {"temperature": 0.7, "maxOutputTokens": 300},
                },
            )
            resp.raise_for_status()
            data = resp.json()
            candidates = data.get("candidates", [])
            if candidates:
                parts = candidates[0].get("content", {}).get("parts", [])
                if parts:
                    return parts[0].get("text", "").strip()
    except Exception as exc:
        logger.warning("Gemini call failed, falling back to local engine: %s", exc)
        return None
    return None


def _build_context_summary(
    user_name: str,
    latest_expression: Optional[str],
    confidence: Optional[float],
    selected_mood: Optional[str],
    preferences: Dict[str, Any],
) -> str:
    parts = [f"User name: {user_name}."]
    if selected_mood:
        parts.append(f"User self-selected mood: {selected_mood}.")
    if latest_expression:
        conf_str = f" ({confidence:.1f}% estimated confidence)" if confidence is not None else ""
        parts.append(f"Most recent estimated facial expression: {latest_expression}{conf_str}.")
    genres = preferences.get("preferred_music_genres") or []
    acts = preferences.get("preferred_activities") or []
    if genres:
        parts.append(f"Preferred music genres: {', '.join(genres)}.")
    if acts:
        parts.append(f"Preferred activity categories: {', '.join(acts)}.")
    return " ".join(parts)


def _contextual_fallback_reply(
    user_message: str,
    user_name: str,
    latest_expression: Optional[str],
    confidence: Optional[float],
    selected_mood: Optional[str],
    preferences: Dict[str, Any],
) -> Tuple[str, List[str]]:
    msg_lower = user_message.lower()
    mood = selected_mood or latest_expression or "Neutral"

    if any(word in msg_lower for word in ["exhausted", "tired", "drained", "burnout", "sleepy", "fatigued"]):
        reply = (
            f"It sounds like today has been demanding, {user_name}. You don't have to push at full speed right now—"
            "would you like to take a 5-minute screen break, listen to something calming, or talk through what's weighing on you?"
        )
        actions = ["Take a 5-minute screen break", "Play Relaxing music", "Drink a glass of water"]
    elif any(word in msg_lower for word in ["anxious", "stressed", "nervous", "worried", "overwhelmed", "panic"]):
        reply = (
            f"That sounds like a lot to carry at once, {user_name}. Let's slow the pace for a moment: "
            "try four slow breaths (in for 4 seconds, out for 6) and focus on just the next small step. Want to unpack what feels most urgent?"
        )
        actions = ["Try a 4-6 breathing exercise", "5-minute guided stillness", "Listen to Peaceful ambient tracks"]
    elif any(word in msg_lower for word in ["sad", "down", "lonely", "upset", "cry", "low"]):
        reply = (
            f"I'm really glad you checked in, {user_name}. Low days can feel heavy, and it's okay not to force instant positivity. "
            "Would a gentle walk, comforting acoustic music, or writing down a few thoughts help right now?"
        )
        actions = ["Practice gratitude or free-writing", "Listen to Peaceful music", "Call or text a trusted friend"]
    elif any(word in msg_lower for word in ["angry", "frustrated", "annoyed", "mad", "irritated"]):
        reply = (
            f"Frustration usually means something matters to you or a boundary felt stretched, {user_name}. "
            "Stepping away from the trigger for a few minutes can give you room to respond on your own terms. Want to talk about what sparked it?"
        )
        actions = ["Go for a brisk 10-minute walk", "Box breathing reset", "Take a screen break"]
    elif any(word in msg_lower for word in ["happy", "great", "excited", "good", "grateful", "proud"]):
        reply = (
            f"That's wonderful to hear, {user_name}! When energy feels lighter, capturing what contributed to it helps you revisit it later. "
            "Would you like some upbeat music or a quick reflection prompt to anchor this moment?"
        )
        actions = ["Save a gratitude note", "Explore Happy & Energetic tracks", "Share your win with a friend"]
    else:
        pref_acts = preferences.get("preferred_activities") or ["Mindfulness"]
        if latest_expression and not selected_mood:
            cue = (
                f"Your recent check-in showed an estimated {latest_expression.lower()} expression"
                + (f" ({confidence:.0f}% confidence)" if confidence else "")
                + "—though only you know how you actually feel inside. "
            )
        else:
            cue = f"Keeping your {mood.lower()} check-in in mind, "
        reply = (
            f"I'm here with you, {user_name}. {cue}"
            f"Tell me a bit more about what's on your mind today, or we can pick a light {pref_acts[0].lower()} reset together."
        )
        actions = ["Try a 5-minute mindfulness pause", "Browse mood-matched music", "Log a mood reflection"]

    return reply, actions


def _suggest_actions_for_mood(mood: str) -> List[str]:
    mapping = {
        "Happy": ["Capture a gratitude note", "Listen to Energetic playlist", "Share positivity with a friend"],
        "Sad": ["5-minute gentle breathing", "Listen to Peaceful acoustic tracks", "Step outside for fresh air"],
        "Angry": ["Take a 10-minute walk", "Try box breathing", "Take a screen break"],
        "Fearful": ["Grounding 5-4-3-2-1 check-in", "Listen to Relaxing ambient audio", "Drink water & stretch"],
        "Surprised": ["Pause for 3 slow breaths", "Write down what changed", "Listen to Focus tracks"],
        "Disgusted": ["Step away from your desk", "Drink cool water", "Listen to Peaceful soundscapes"],
        "Neutral": ["5-minute mindfulness reset", "Explore Focus music", "Stretch your shoulders"],
    }
    return mapping.get(mood, mapping["Neutral"])


async def generate_motivational_message(
    expression: str,
    confidence: float,
    user_name: str,
    preferences: Dict[str, Any],
) -> Tuple[str, str]:
    provider = _resolve_provider()
    context = _build_context_summary(user_name, expression, confidence, None, preferences)
    prompt = (
        f"{context}\nGenerate a warm, grounded, 2-sentence motivational wellness message for {user_name} "
        f"acknowledging that the expression '{expression}' is only an approximate visual cue."
    )

    if provider == "openai":
        text = await _call_openai([
            {"role": "system", "content": COMPANION_SYSTEM_PROMPT},
            {"role": "user", "content": prompt},
        ])
        if text:
            return text, "llm:openai"
    elif provider == "gemini":
        text = await _call_gemini(COMPANION_SYSTEM_PROMPT, prompt)
        if text:
            return text, "llm:gemini"

    return MOTIVATION_FALLBACKS.get(expression, MOTIVATION_FALLBACKS["Neutral"]), "fallback"


async def generate_companion_reply(
    user_message: str,
    user_name: str,
    history: List[Dict[str, str]],
    latest_expression: Optional[str],
    confidence: Optional[float],
    selected_mood: Optional[str],
    preferences: Dict[str, Any],
    share_context: bool = True,
) -> Tuple[str, List[str], str]:
    provider = _resolve_provider()
    mood_for_actions = selected_mood or latest_expression or "Neutral"

    if share_context:
        context_str = _build_context_summary(user_name, latest_expression, confidence, selected_mood, preferences)
    else:
        context_str = f"User name: {user_name}. (Mood context sharing disabled by user privacy preferences.)"

    if provider == "openai":
        messages = [
            {"role": "system", "content": f"{COMPANION_SYSTEM_PROMPT}\n\nContext: {context_str}"},
            *history[-8:],
            {"role": "user", "content": user_message},
        ]
        reply = await _call_openai(messages)
        if reply:
            return reply, _suggest_actions_for_mood(mood_for_actions), "llm:openai"
    elif provider == "gemini":
        hist_text = "\n".join(f"{m['role'].capitalize()}: {m['content']}" for m in history[-8:])
        full_prompt = f"Context: {context_str}\n\nRecent conversation:\n{hist_text}\n\nUser: {user_message}"
        reply = await _call_gemini(COMPANION_SYSTEM_PROMPT, full_prompt)
        if reply:
            return reply, _suggest_actions_for_mood(mood_for_actions), "llm:gemini"

    fallback_reply, actions = _contextual_fallback_reply(
        user_message=user_message,
        user_name=user_name,
        latest_expression=latest_expression if share_context else None,
        confidence=confidence if share_context else None,
        selected_mood=selected_mood,
        preferences=preferences,
    )
    return fallback_reply, actions, "fallback"

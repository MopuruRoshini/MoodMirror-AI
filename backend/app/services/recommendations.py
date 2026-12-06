import asyncio
import logging
import re
import time
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import quote_plus

import httpx

from app.core.config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()

ALLOWED_LANGUAGES: Tuple[str, ...] = ("Telugu", "Hindi", "Tamil")

MUSIC_CATEGORIES: List[str] = [
    "Happy",
    "Sad",
    "Angry",
    "Romantic",
    "Relaxing",
    "Focus",
    "Motivational",
    "Energetic",
    "Peaceful",
    "Lo-Fi",
]

EXPRESSION_TO_MUSIC_CATEGORY: Dict[str, str] = {
    "Happy": "Happy",
    "Sad": "Sad",
    "Angry": "Angry",
    "Fearful": "Peaceful",
    "Surprised": "Energetic",
    "Disgusted": "Relaxing",
    "Neutral": "Focus",
}

# Verified Telugu, Hindi, and Tamil catalog curated for all 10 emotional moods.
# When iTunes Search connectivity is available, each entry is matched strictly against
# official iTunes India (country=IN) metadata to attach real 600x600 album art,
# official album names, and 30-second licensed audio previews.
CURATED_MUSIC_CATALOG: Dict[str, Dict[str, List[Dict[str, str]]]] = {
    "Happy": {
        "Telugu": [
            {"song_title": "Buttabomma", "artist": "Armaan Malik", "album_name": "Ala Vaikunthapurramuloo", "genre": "Telugu"},
            {"song_title": "Ramuloo Ramulaa", "artist": "Anurag Kulkarni", "album_name": "Ala Vaikunthapurramuloo", "genre": "Telugu"},
            {"song_title": "Inkem Inkem Inkem Kaavaale", "artist": "Sid Sriram", "album_name": "Geetha Govindam", "genre": "Telugu"},
            {"song_title": "Naatu Naatu", "artist": "Rahul Sipligunj", "album_name": "RRR", "genre": "Telugu"},
        ],
        "Hindi": [
            {"song_title": "Badtameez Dil", "artist": "Benny Dayal", "album_name": "Yeh Jawaani Hai Deewani", "genre": "Bollywood"},
            {"song_title": "Ilahi", "artist": "Arijit Singh", "album_name": "Yeh Jawaani Hai Deewani", "genre": "Bollywood"},
            {"song_title": "Gallan Goodiyaan", "artist": "Shankar-Ehsaan-Loy", "album_name": "Dil Dhadakne Do", "genre": "Bollywood"},
            {"song_title": "London Thumakda", "artist": "Labh Janjua", "album_name": "Queen", "genre": "Bollywood"},
        ],
        "Tamil": [
            {"song_title": "Vaathi Coming", "artist": "Anirudh Ravichander", "album_name": "Master", "genre": "Tamil"},
            {"song_title": "Rowdy Baby", "artist": "Dhanush", "album_name": "Maari 2", "genre": "Tamil"},
            {"song_title": "Arabic Kuthu", "artist": "Anirudh Ravichander", "album_name": "Beast", "genre": "Tamil"},
            {"song_title": "Selfie Pulla", "artist": "Vijay", "album_name": "Kaththi", "genre": "Tamil"},
        ],
    },
    "Sad": {
        "Telugu": [
            {"song_title": "Adiga Adiga", "artist": "Sid Sriram", "album_name": "Ninnu Kori", "genre": "Telugu"},
            {"song_title": "Undiporaadhey", "artist": "Sid Sriram", "album_name": "Hushaaru", "genre": "Telugu"},
            {"song_title": "Priyathama Priyathama", "artist": "Chinmayi", "album_name": "Majili", "genre": "Telugu"},
            {"song_title": "Yemito", "artist": "Haricharan", "album_name": "Andala Rakshasi", "genre": "Telugu"},
        ],
        "Hindi": [
            {"song_title": "Channa Mereya", "artist": "Arijit Singh", "album_name": "Ae Dil Hai Mushkil", "genre": "Bollywood"},
            {"song_title": "Agar Tum Saath Ho", "artist": "Alka Yagnik", "album_name": "Tamasha", "genre": "Bollywood"},
            {"song_title": "Tum Hi Ho", "artist": "Arijit Singh", "album_name": "Aashiqui 2", "genre": "Bollywood"},
            {"song_title": "Tujhe Kitna Chahne Lage", "artist": "Arijit Singh", "album_name": "Kabir Singh", "genre": "Bollywood"},
        ],
        "Tamil": [
            {"song_title": "Po Nee Po", "artist": "Mohit Chauhan", "album_name": "3", "genre": "Tamil"},
            {"song_title": "Kanave Kanave", "artist": "Anirudh Ravichander", "album_name": "David", "genre": "Tamil"},
            {"song_title": "Maruvaarthai", "artist": "Sid Sriram", "album_name": "Enai Noki Paayum Thota", "genre": "Tamil"},
            {"song_title": "Unakkenna Venum Sollu", "artist": "Benny Dayal", "album_name": "Yennai Arindhaal", "genre": "Tamil"},
        ],
    },
    "Angry": {
        "Telugu": [
            {"song_title": "Komuram Bheemudo", "artist": "Kaala Bhairava", "album_name": "RRR", "genre": "Telugu"},
            {"song_title": "Sivuni Aana", "artist": "M.M. Keeravani", "album_name": "Baahubali", "genre": "Telugu"},
            {"song_title": "Dhruva Dhruva", "artist": "Amit Mishra", "album_name": "Dhruva", "genre": "Telugu"},
            {"song_title": "Bheemla Nayak", "artist": "Thaman S", "album_name": "Bheemla Nayak", "genre": "Telugu"},
        ],
        "Hindi": [
            {"song_title": "Saadda Haq", "artist": "Mohit Chauhan", "album_name": "Rockstar", "genre": "Bollywood"},
            {"song_title": "Khalibali", "artist": "Shivam Pathak", "album_name": "Padmaavat", "genre": "Bollywood"},
            {"song_title": "Malhari", "artist": "Vishal Dadlani", "album_name": "Bajirao Mastani", "genre": "Bollywood"},
            {"song_title": "Jee Karda", "artist": "Divya Kumar", "album_name": "Badlapur", "genre": "Bollywood"},
        ],
        "Tamil": [
            {"song_title": "Neruppu Da", "artist": "Arunraja Kamaraj", "album_name": "Kabali", "genre": "Tamil"},
            {"song_title": "Once Upon a Time", "artist": "Anirudh Ravichander", "album_name": "Vikram", "genre": "Tamil"},
            {"song_title": "Beast Mode", "artist": "Anirudh Ravichander", "album_name": "Beast", "genre": "Tamil"},
            {"song_title": "Aaluma Doluma", "artist": "Anirudh Ravichander", "album_name": "Vedalam", "genre": "Tamil"},
        ],
    },
    "Romantic": {
        "Telugu": [
            {"song_title": "Samajavaragamana", "artist": "Sid Sriram", "album_name": "Ala Vaikunthapurramuloo", "genre": "Telugu"},
            {"song_title": "Inthandham", "artist": "S.P. Charan", "album_name": "Sita Ramam", "genre": "Telugu"},
            {"song_title": "Srivalli", "artist": "Sid Sriram", "album_name": "Pushpa", "genre": "Telugu"},
            {"song_title": "Kalaavathi", "artist": "Sid Sriram", "album_name": "Sarkaru Vaari Paata", "genre": "Telugu"},
        ],
        "Hindi": [
            {"song_title": "Kesariya", "artist": "Arijit Singh", "album_name": "Brahmastra", "genre": "Bollywood"},
            {"song_title": "Raataan Lambiyan", "artist": "Jubin Nautiyal", "album_name": "Shershaah", "genre": "Bollywood"},
            {"song_title": "Pehli Nazar Mein", "artist": "Atif Aslam", "album_name": "Race", "genre": "Bollywood"},
            {"song_title": "Tera Ban Jaunga", "artist": "Akhil Sachdeva", "album_name": "Kabir Singh", "genre": "Bollywood"},
        ],
        "Tamil": [
            {"song_title": "Munbe Vaa", "artist": "Naresh Iyer", "album_name": "Sillunu Oru Kadhal", "genre": "Tamil"},
            {"song_title": "Vaseegara", "artist": "Bombay Jayashri", "album_name": "Minnale", "genre": "Tamil"},
            {"song_title": "Hosanna", "artist": "Vijay Prakash", "album_name": "Vinnaithaandi Varuvaayaa", "genre": "Tamil"},
            {"song_title": "Enna Solla Pogirai", "artist": "Shankar Mahadevan", "album_name": "Kandukondain Kandukondain", "genre": "Tamil"},
        ],
    },
    "Relaxing": {
        "Telugu": [
            {"song_title": "Gaali Vaaluga", "artist": "Anirudh Ravichander", "album_name": "Agnyaathavaasi", "genre": "Telugu"},
            {"song_title": "Vellipomaakey", "artist": "Sid Sriram", "album_name": "Sahasam Swasaga Sagipo", "genre": "Telugu"},
            {"song_title": "Nuvvena", "artist": "Shreya Ghoshal", "album_name": "Anand", "genre": "Telugu"},
            {"song_title": "Maate Vinadhuga", "artist": "Sid Sriram", "album_name": "Taxiwaala", "genre": "Telugu"},
        ],
        "Hindi": [
            {"song_title": "Kun Faya Kun", "artist": "A.R. Rahman", "album_name": "Rockstar", "genre": "Bollywood"},
            {"song_title": "Iktara", "artist": "Kavita Seth", "album_name": "Wake Up Sid", "genre": "Bollywood"},
            {"song_title": "Kabira", "artist": "Tochi Raina", "album_name": "Yeh Jawaani Hai Deewani", "genre": "Bollywood"},
            {"song_title": "Sham", "artist": "Amit Trivedi", "album_name": "Aisha", "genre": "Bollywood"},
        ],
        "Tamil": [
            {"song_title": "Pachai Nirame", "artist": "Hariharan", "album_name": "Alaipayuthey", "genre": "Tamil"},
            {"song_title": "Nenjukkul Peidhidum", "artist": "Hariharan", "album_name": "Vaaranam Aayiram", "genre": "Tamil"},
            {"song_title": "Moongil Thottam", "artist": "Abhay Jodhpurkar", "album_name": "Kadal", "genre": "Tamil"},
            {"song_title": "Thendral Vanthu", "artist": "Ilaiyaraaja", "album_name": "Thendrale Ennai Thodu", "genre": "Tamil"},
        ],
    },
    "Focus": {
        "Telugu": [
            {"song_title": "Sirivennela", "artist": "Anurag Kulkarni", "album_name": "Shyam Singha Roy", "genre": "Telugu"},
            {"song_title": "Oke Oka Lokam", "artist": "Sid Sriram", "album_name": "Sashi", "genre": "Telugu"},
            {"song_title": "Nee Chitram Choosi", "artist": "Anurag Kulkarni", "album_name": "Love Story", "genre": "Telugu"},
            {"song_title": "Kallu Moosi", "artist": "Karthik", "album_name": "Majnu", "genre": "Telugu"},
        ],
        "Hindi": [
            {"song_title": "Safarnama", "artist": "Lucky Ali", "album_name": "Tamasha", "genre": "Bollywood"},
            {"song_title": "Khaabon Ke Parinday", "artist": "Alyssa Mendonsa", "album_name": "Zindagi Na Milegi Dobara", "genre": "Bollywood"},
            {"song_title": "Phir Se Ud Chala", "artist": "Mohit Chauhan", "album_name": "Rockstar", "genre": "Bollywood"},
            {"song_title": "Pashmina", "artist": "Amit Trivedi", "album_name": "Fitoor", "genre": "Bollywood"},
        ],
        "Tamil": [
            {"song_title": "The Life of Ram", "artist": "Pradeep Kumar", "album_name": "96", "genre": "Tamil"},
            {"song_title": "Kaathalae Kaathalae", "artist": "Chinmayi", "album_name": "96", "genre": "Tamil"},
            {"song_title": "New York Nagaram", "artist": "A.R. Rahman", "album_name": "Sillunu Oru Kadhal", "genre": "Tamil"},
            {"song_title": "Naan Nee", "artist": "Shakthisree Gopalan", "album_name": "Madras", "genre": "Tamil"},
        ],
    },
    "Motivational": {
        "Telugu": [
            {"song_title": "Chal Chalo Chalo", "artist": "Raghu Dixit", "album_name": "S/O Satyamurthy", "genre": "Telugu"},
            {"song_title": "Asha Pasham", "artist": "Anurag Kulkarni", "album_name": "C/o Kancharapalem", "genre": "Telugu"},
            {"song_title": "Gelupu Talupule", "artist": "KK", "album_name": "Theenmaar", "genre": "Telugu"},
            {"song_title": "Saahore Baahubali", "artist": "Daler Mehndi", "album_name": "Baahubali 2", "genre": "Telugu"},
        ],
        "Hindi": [
            {"song_title": "Kar Har Maidaan Fateh", "artist": "Sukhwinder Singh", "album_name": "Sanju", "genre": "Bollywood"},
            {"song_title": "Lakshya", "artist": "Shankar Mahadevan", "album_name": "Lakshya", "genre": "Bollywood"},
            {"song_title": "Zinda", "artist": "Siddharth Mahadevan", "album_name": "Bhaag Milkha Bhaag", "genre": "Bollywood"},
            {"song_title": "Chak De India", "artist": "Sukhwinder Singh", "album_name": "Chak De! India", "genre": "Bollywood"},
        ],
        "Tamil": [
            {"song_title": "Ethir Neechal", "artist": "Anirudh Ravichander", "album_name": "Ethir Neechal", "genre": "Tamil"},
            {"song_title": "Vetri Kodi Kattu", "artist": "Palaniswamy", "album_name": "Padayappa", "genre": "Tamil"},
            {"song_title": "Ella Pugazhum", "artist": "A.R. Rahman", "album_name": "Azhagiya Tamil Magan", "genre": "Tamil"},
            {"song_title": "Aagasam", "artist": "Christin Jos", "album_name": "Soorarai Pottru", "genre": "Tamil"},
        ],
    },
    "Energetic": {
        "Telugu": [
            {"song_title": "Oo Antava", "artist": "Indravathi Chauhan", "album_name": "Pushpa", "genre": "Telugu"},
            {"song_title": "Mind Block", "artist": "Blaaze", "album_name": "Sarileru Neekevvaru", "genre": "Telugu"},
            {"song_title": "Seeti Maar", "artist": "Jaspreet Jasz", "album_name": "DJ", "genre": "Telugu"},
            {"song_title": "Jigelu Rani", "artist": "Rela Kumar", "album_name": "Rangasthalam", "genre": "Telugu"},
        ],
        "Hindi": [
            {"song_title": "Kala Chashma", "artist": "Badshah", "album_name": "Baar Baar Dekho", "genre": "Bollywood"},
            {"song_title": "Ghungroo", "artist": "Arijit Singh", "album_name": "War", "genre": "Bollywood"},
            {"song_title": "Kar Gayi Chull", "artist": "Badshah", "album_name": "Kapoor & Sons", "genre": "Bollywood"},
            {"song_title": "Balam Pichkari", "artist": "Vishal Dadlani", "album_name": "Yeh Jawaani Hai Deewani", "genre": "Bollywood"},
        ],
        "Tamil": [
            {"song_title": "Enjoy Enjaami", "artist": "Dhee", "album_name": "Enjoy Enjaami", "genre": "Tamil"},
            {"song_title": "Master the Blaster", "artist": "Anirudh Ravichander", "album_name": "Master", "genre": "Tamil"},
            {"song_title": "Kutti Story", "artist": "Vijay", "album_name": "Master", "genre": "Tamil"},
            {"song_title": "Don'u Don'u Don'u", "artist": "Anirudh Ravichander", "album_name": "Maari", "genre": "Tamil"},
        ],
    },
    "Peaceful": {
        "Telugu": [
            {"song_title": "Ninnu Chuse Anandamlo", "artist": "Sid Sriram", "album_name": "Gang Leader", "genre": "Telugu"},
            {"song_title": "Vintunnava", "artist": "Karthik", "album_name": "Ye Maaya Chesave", "genre": "Telugu"},
            {"song_title": "Manasa Manasa", "artist": "Sid Sriram", "album_name": "Most Eligible Bachelor", "genre": "Telugu"},
            {"song_title": "Telisiney Na Nuvvey", "artist": "Revanth", "album_name": "Arjun Reddy", "genre": "Telugu"},
        ],
        "Hindi": [
            {"song_title": "Aayat", "artist": "Arijit Singh", "album_name": "Bajirao Mastani", "genre": "Bollywood"},
            {"song_title": "Namo Namo", "artist": "Amit Trivedi", "album_name": "Kedarnath", "genre": "Bollywood"},
            {"song_title": "Qaafirana", "artist": "Arijit Singh", "album_name": "Kedarnath", "genre": "Bollywood"},
            {"song_title": "Dilbaro", "artist": "Harshdeep Kaur", "album_name": "Raazi", "genre": "Bollywood"},
        ],
        "Tamil": [
            {"song_title": "Vennilave", "artist": "Hariharan", "album_name": "Minsara Kanavu", "genre": "Tamil"},
            {"song_title": "Kannathil Muthamittal", "artist": "Chinmayi", "album_name": "Kannathil Muthamittal", "genre": "Tamil"},
            {"song_title": "Ennavale Adi Ennavale", "artist": "Unnikrishnan", "album_name": "Kadhalan", "genre": "Tamil"},
            {"song_title": "Pudhu Vellai Mazhai", "artist": "Sujatha", "album_name": "Roja", "genre": "Tamil"},
        ],
    },
    "Lo-Fi": {
        "Telugu": [
            {"song_title": "Evare", "artist": "Vijay Yesudas", "album_name": "Premam", "genre": "Telugu"},
            {"song_title": "Arere Yekkada", "artist": "Naresh Iyer", "album_name": "Nenu Local", "genre": "Telugu"},
            {"song_title": "Kallolam", "artist": "Anurag Kulkarni", "album_name": "Padi Padi Leche Manasu", "genre": "Telugu"},
            {"song_title": "Nuvvele Nuvvele", "artist": "Shweta Mohan", "album_name": "Jaya Janaki Nayaka", "genre": "Telugu"},
        ],
        "Hindi": [
            {"song_title": "Tum Se Hi (Lofi Flip)", "artist": "Pritam", "album_name": "Tum Se Hi Lofi", "genre": "Bollywood"},
            {"song_title": "Kaise Hua", "artist": "Vishal Mishra", "album_name": "Kabir Singh", "genre": "Bollywood"},
            {"song_title": "Tera Yaar Hoon Main", "artist": "Arijit Singh", "album_name": "Sonu Ke Titu Ki Sweety", "genre": "Bollywood"},
            {"song_title": "Kho Gaye Hum Kahan", "artist": "Jasleen Royal", "album_name": "Baar Baar Dekho", "genre": "Bollywood"},
        ],
        "Tamil": [
            {"song_title": "Munbe Vaa (Lofi Mix)", "artist": "A.R. Rahman", "album_name": "Munbe Vaa (Lofi Mix)", "genre": "Tamil"},
            {"song_title": "Thalli Pogathey", "artist": "Sid Sriram", "album_name": "Achcham Yenbadhu Madamaiyada", "genre": "Tamil"},
            {"song_title": "Neeyum Naanum", "artist": "Anirudh Ravichander", "album_name": "Naanum Rowdy Dhaan", "genre": "Tamil"},
            {"song_title": "Innum Konjam Naeram", "artist": "Vijay Prakash", "album_name": "Maryan", "genre": "Tamil"},
        ],
    },
}

ACTIVITY_CATALOG: List[Dict[str, str]] = [
    {
        "title": "5-Minute Mindful Breathing",
        "description": "Sit comfortably and follow a slow 4-second inhale, 6-second exhale cadence to settle your nervous system.",
        "duration": "5 min",
        "category": "Mindfulness",
        "suggested_mood": "Angry",
    },
    {
        "title": "Guided Body Scan Meditation",
        "description": "Notice tension from shoulders to jaw and gently release each area with calm awareness.",
        "duration": "7 min",
        "category": "Mindfulness",
        "suggested_mood": "Fearful",
    },
    {
        "title": "Brisk Outdoor Walk",
        "description": "Step outside for natural light and gentle movement without checking notifications.",
        "duration": "15 min",
        "category": "Movement",
        "suggested_mood": "Sad",
    },
    {
        "title": "Hydration & Posture Reset",
        "description": "Drink a full glass of water, roll your shoulders back, and look at a distant point for 20 seconds.",
        "duration": "3 min",
        "category": "Wellness",
        "suggested_mood": "Neutral",
    },
    {
        "title": "Gratitude Micro-Journaling",
        "description": "Write down three small things that went smoothly or felt meaningful today.",
        "duration": "5 min",
        "category": "Reflection",
        "suggested_mood": "Happy",
    },
    {
        "title": "Intentional Screen Break",
        "description": "Close bright tabs, dim harsh lighting, and let your eyes rest away from screens.",
        "duration": "10 min",
        "category": "Digital Detox",
        "suggested_mood": "Disgusted",
    },
    {
        "title": "Reach Out to a Friend",
        "description": "Send a short voice note or message to someone you trust just to say hello.",
        "duration": "10 min",
        "category": "Social",
        "suggested_mood": "Sad",
    },
    {
        "title": "Focus Block Warmup",
        "description": "Pick one single priority, set a 20-minute timer, and pair it with instrumental music.",
        "duration": "20 min",
        "category": "Focus",
        "suggested_mood": "Neutral",
    },
    {
        "title": "Box Breathing Reset",
        "description": "Inhale 4s, hold 4s, exhale 4s, hold 4s for four cycles to regain steady clarity.",
        "duration": "4 min",
        "category": "Mindfulness",
        "suggested_mood": "Surprised",
    },
    {
        "title": "Stretch & Mobility Flow",
        "description": "Gentle neck, wrist, and upper-back stretches to release physical stiffness.",
        "duration": "8 min",
        "category": "Movement",
        "suggested_mood": "Happy",
    },
]

# In-memory TTL cache for resolved iTunes tracks: key -> (timestamp, resolved_dict)
_ITUNES_CACHE: Dict[Tuple[str, str, str], Tuple[float, Dict[str, Any]]] = {}
_CACHE_TTL_SECONDS = 24 * 3600


def _load_verified_itunes_cache() -> None:
    import json
    from pathlib import Path

    cache_file = Path(__file__).resolve().parent / "itunes_verified_cache.json"
    if not cache_file.exists():
        return
    try:
        raw = json.loads(cache_file.read_text(encoding="utf-8"))
        now = time.time()
        for raw_key, payload in raw.items():
            parts = raw_key.split("||")
            if len(parts) == 3 and payload.get("album_art"):
                _ITUNES_CACHE[(parts[0], parts[1], parts[2])] = (now, payload)
    except Exception as exc:
        logger.debug("Could not preload verified iTunes cache: %s", exc)


_load_verified_itunes_cache()

# Precomputed index of known artists & songs for fast verified language matching during search
_VERIFIED_ARTIST_LANGUAGES: Dict[str, set] = {}
_VERIFIED_TRACK_INDEX: List[Dict[str, str]] = []
for _mood, _lang_map in CURATED_MUSIC_CATALOG.items():
    for _lang, _items in _lang_map.items():
        for _item in _items:
            _artist_key = _item["artist"].lower()
            _VERIFIED_ARTIST_LANGUAGES.setdefault(_artist_key, set()).add(_lang)
            _VERIFIED_TRACK_INDEX.append({**_item, "language": _lang, "mood_category": _mood})

_DISALLOWED_LANGUAGE_HINTS = (
    "punjabi",
    "malayalam",
    "kannada",
    "marathi",
    "bengali",
    "haryanvi",
    "bhojpuri",
    "gujarati",
    "english",
    "spanish",
    "korean",
    "k-pop",
    "japanese",
    "arabic",
    "french",
)


def _norm_text(value: Optional[str]) -> str:
    return re.sub(r"[^a-z0-9\s]", " ", (value or "").lower()).strip()


def _tokens(value: Optional[str]) -> List[str]:
    return [t for t in _norm_text(value).split() if len(t) >= 2]


def resolve_music_category(category: Optional[str], expression: Optional[str]) -> str:
    if category:
        for valid in MUSIC_CATEGORIES:
            if valid.lower() == category.strip().lower():
                return valid
    if expression:
        return EXPRESSION_TO_MUSIC_CATEGORY.get(expression, "Focus")
    return "Relaxing"


def resolve_language_filter(language: Optional[str]) -> Tuple[str, bool]:
    """Return (canonical_filter_label, is_valid_or_all)."""
    if not language:
        return "All Languages", True
    cleaned = language.strip().lower()
    if cleaned in ("all", "all languages", "any"):
        return "All Languages", True
    for allowed in ALLOWED_LANGUAGES:
        if allowed.lower() == cleaned:
            return allowed, True
    return language.strip(), False


def _infer_verified_language(item: Dict[str, Any]) -> Optional[str]:
    """Strictly verify whether an iTunes track belongs to Telugu, Hindi, or Tamil.

    Returns 'Telugu', 'Hindi', or 'Tamil', or None when language cannot be reliably verified.
    """
    genre = (item.get("primaryGenreName") or "").lower()
    title = item.get("trackName") or ""
    album = item.get("collectionName") or ""
    artist = item.get("artistName") or ""
    combined = f"{title} {album} {genre}".lower()

    # Explicitly reject other regional or non-target languages unless clearly overridden
    for bad in _DISALLOWED_LANGUAGE_HINTS:
        if bad in genre:
            return None

    # 1. Explicit iTunes primaryGenreName checks
    if "telugu" in genre or "tollywood" in genre:
        if "(tamil)" in combined or "[tamil]" in combined or "(hindi)" in combined or "[hindi]" in combined:
            return None
        return "Telugu"
    if "tamil" in genre or "kollywood" in genre:
        if "(telugu)" in combined or "[telugu]" in combined or "(hindi)" in combined or "[hindi]" in combined:
            return None
        return "Tamil"
    if "bollywood" in genre or "hindi" in genre:
        if "(telugu)" in combined or "[telugu]" in combined or "(tamil)" in combined or "[tamil]" in combined:
            return None
        return "Hindi"

    # 2. Native Unicode script detection in track or album title
    if re.search(r"[\u0C00-\u0C7F]", f"{title} {album}"):
        return "Telugu"
    if re.search(r"[\u0B80-\u0BFF]", f"{title} {album}"):
        return "Tamil"
    if re.search(r"[\u0900-\u097F]", f"{title} {album}"):
        return "Hindi"

    # 3. Explicit parenthetical/bracketed language markers in title/album on Indian Soundtrack tracks
    if re.search(r"[\(\[]\s*telugu\s*[\)\]]", combined):
        return "Telugu"
    if re.search(r"[\(\[]\s*tamil\s*[\)\]]", combined):
        return "Tamil"
    if re.search(r"[\(\[]\s*hindi\s*[\)\]]", combined):
        return "Hindi"

    # 4. Exact curated track match fallback (when iTunes marks a real movie track generically as "Soundtrack")
    t_norm = _norm_text(title)
    a_norm = _norm_text(artist)
    for entry in _VERIFIED_TRACK_INDEX:
        c_title = _norm_text(entry["song_title"])
        c_artist = _norm_text(entry["artist"])
        if c_title and c_title in t_norm and (not c_artist or c_artist.split()[0] in a_norm):
            return entry["language"]

    # Language could not be reliably verified as Telugu, Hindi, or Tamil
    return None


def _score_curated_itunes_candidate(
    item: Dict[str, Any],
    expected_title: str,
    expected_artist: str,
    expected_album: str,
    expected_language: str,
) -> Optional[int]:
    """Score how accurately an iTunes item matches the expected curated track. Returns None if invalid."""
    track_name = item.get("trackName") or ""
    artist_name = item.get("artistName") or ""
    album_name = item.get("collectionName") or ""
    genre = (item.get("primaryGenreName") or "").lower()

    if not track_name or not artist_name:
        return None

    # Title similarity gate (prevents unrelated tracks like Dance Monkey matching Naatu Naatu)
    exp_tokens = _tokens(expected_title)
    got_norm = _norm_text(track_name)
    exp_norm = _norm_text(expected_title)
    matched_tokens = sum(1 for tok in exp_tokens if tok in got_norm)
    if exp_norm not in got_norm and matched_tokens < max(1, (len(exp_tokens) + 1) // 2):
        return None

    # Reject dubbed versions or wrong-language editions
    other_langs = [l.lower() for l in ALLOWED_LANGUAGES if l != expected_language]
    combined = f"{track_name} {album_name}".lower()
    for other in other_langs:
        if f"({other})" in combined or f"[{other}]" in combined or genre == other:
            return None

    # Reject obvious non-target genres
    for bad in _DISALLOWED_LANGUAGE_HINTS:
        if bad in genre:
            return None

    score = matched_tokens * 20
    if exp_norm == got_norm or got_norm.startswith(exp_norm):
        score += 40

    # Artist match
    artist_tokens = _tokens(expected_artist)
    got_artist_norm = _norm_text(artist_name)
    if any(tok in got_artist_norm for tok in artist_tokens):
        score += 35

    # Album match
    album_tokens = _tokens(expected_album)
    got_album_norm = _norm_text(album_name)
    if any(tok in got_album_norm for tok in album_tokens):
        score += 25

    # Genre matches target language
    if expected_language == "Hindi" and ("bollywood" in genre or "hindi" in genre or "indian" in genre):
        score += 20
    elif expected_language.lower() in genre:
        score += 25

    # Avoid cover / karaoke / 8D spam when originals exist
    lower_all = combined
    if any(spam in lower_all for spam in ("cover version", "karaoke", "tribute", "instrumental version")):
        score -= 45

    if item.get("previewUrl"):
        score += 5
    return score


async def _resolve_curated_song(
    client: httpx.AsyncClient,
    item: Dict[str, str],
    language: str,
    mood_category: str,
) -> Dict[str, Any]:
    cache_key = (item["song_title"].lower(), item["artist"].lower(), language)
    now = time.time()
    cached = _ITUNES_CACHE.get(cache_key)
    if cached and now - cached[0] < _CACHE_TTL_SECONDS:
        return {**cached[1], "mood_category": mood_category}

    spotify_q = quote_plus(f"{item['song_title']} {item['artist']} {language}")
    fallback = {
        "song_title": item["song_title"],
        "artist": item["artist"],
        "album_name": item.get("album_name"),
        "album_art": None,
        "language": language,
        "genre": f"{language} · {item.get('genre', language)}",
        "mood_category": mood_category,
        "preview_url": None,
        "external_url": f"https://open.spotify.com/search/{spotify_q}",
        "source": "curated-catalog",
    }

    if not settings.ENABLE_ITUNES_SEARCH:
        return fallback

    query = f"{item['song_title']} {item['album_name']} {language}"
    try:
        resp = await client.get(
            "https://itunes.apple.com/search",
            params={"term": query, "country": "IN", "media": "music", "entity": "song", "limit": 8},
        )
        resp.raise_for_status()
        results = resp.json().get("results", [])

        best_item = None
        best_score = -999
        for cand in results:
            sc = _score_curated_itunes_candidate(
                cand,
                expected_title=item["song_title"],
                expected_artist=item["artist"],
                expected_album=item.get("album_name", ""),
                expected_language=language,
            )
            if sc is not None and sc > best_score:
                best_score = sc
                best_item = cand

        # Retry with artist query if album query had no match
        if best_item is None or best_score < 20:
            resp2 = await client.get(
                "https://itunes.apple.com/search",
                params={
                    "term": f"{item['song_title']} {item['artist']}",
                    "country": "IN",
                    "media": "music",
                    "entity": "song",
                    "limit": 8,
                },
            )
            resp2.raise_for_status()
            for cand in resp2.json().get("results", []):
                sc = _score_curated_itunes_candidate(
                    cand,
                    expected_title=item["song_title"],
                    expected_artist=item["artist"],
                    expected_album=item.get("album_name", ""),
                    expected_language=language,
                )
                if sc is not None and sc > best_score:
                    best_score = sc
                    best_item = cand

        if best_item is not None and best_score >= 20:
            art_raw = best_item.get("artworkUrl100", "")
            art = art_raw.replace("100x100bb", "600x600bb") if art_raw else None
            resolved = {
                "song_title": best_item.get("trackName") or item["song_title"],
                "artist": best_item.get("artistName") or item["artist"],
                "album_name": best_item.get("collectionName") or item.get("album_name"),
                "album_art": art,
                "language": language,
                "genre": f"{language} · {best_item.get('primaryGenreName') or item.get('genre', language)}",
                "mood_category": mood_category,
                "preview_url": best_item.get("previewUrl"),
                "external_url": best_item.get("trackViewUrl") or fallback["external_url"],
                "source": "itunes-api",
            }
            _ITUNES_CACHE[cache_key] = (now, resolved)
            return resolved
    except Exception as exc:
        logger.debug("iTunes lookup fallback for %s (%s): %s", item["song_title"], language, exc)

    return fallback


async def _search_verified_itunes(
    client: httpx.AsyncClient,
    search_query: str,
    target_languages: Tuple[str, ...],
    mood_category: str,
    limit: int = 8,
) -> List[Dict[str, Any]]:
    """Query iTunes India and strictly keep ONLY songs verified to be in Telugu, Hindi, or Tamil."""
    queries = (
        [f"{search_query} {lang}" for lang in target_languages]
        if len(target_languages) <= 2
        else [search_query, f"{search_query} telugu", f"{search_query} hindi", f"{search_query} tamil"]
    )
    results_out: List[Dict[str, Any]] = []
    seen = set()

    async def _fetch_q(q_term: str) -> List[Dict[str, Any]]:
        try:
            r = await client.get(
                "https://itunes.apple.com/search",
                params={"term": q_term, "country": "IN", "media": "music", "entity": "song", "limit": 10},
            )
            r.raise_for_status()
            return r.json().get("results", [])
        except Exception:
            return []

    batches = await asyncio.gather(*[_fetch_q(qt) for qt in queries])
    for batch in batches:
        for item in batch:
            verified_lang = _infer_verified_language(item)
            if verified_lang is None or verified_lang not in target_languages:
                continue
            title = item.get("trackName")
            artist = item.get("artistName")
            if not title or not artist:
                continue
            key = (_norm_text(title), _norm_text(artist))
            if key in seen:
                continue
            seen.add(key)
            art_raw = item.get("artworkUrl100", "")
            art = art_raw.replace("100x100bb", "600x600bb") if art_raw else None
            results_out.append({
                "song_title": title,
                "artist": artist,
                "album_name": item.get("collectionName"),
                "album_art": art,
                "language": verified_lang,
                "genre": f"{verified_lang} · {item.get('primaryGenreName') or verified_lang}",
                "mood_category": mood_category,
                "preview_url": item.get("previewUrl"),
                "external_url": item.get("trackViewUrl")
                or f"https://open.spotify.com/search/{quote_plus(f'{title} {artist} {verified_lang}')}",
                "source": "itunes-api",
            })
            if len(results_out) >= limit:
                return results_out
    return results_out


def _interleave_by_language(
    entries: List[Tuple[str, Dict[str, str], str]],
    target_languages: Tuple[str, ...],
) -> List[Tuple[str, Dict[str, str], str]]:
    """Interleave (language, entry, mood) round-robin so Telugu, Hindi, and Tamil appear balanced."""
    buckets: Dict[str, List[Tuple[str, Dict[str, str], str]]] = {lang: [] for lang in target_languages}
    for lang, item, mood in entries:
        if lang in buckets:
            buckets[lang].append((lang, item, mood))

    mixed: List[Tuple[str, Dict[str, str], str]] = []
    idx = 0
    while True:
        added = False
        for lang in target_languages:
            if idx < len(buckets[lang]):
                mixed.append(buckets[lang][idx])
                added = True
        if not added:
            break
        idx += 1
    return mixed


async def fetch_music_recommendations(
    category: Optional[str] = None,
    detected_expression: Optional[str] = None,
    language: Optional[str] = None,
    search_query: Optional[str] = None,
) -> Tuple[str, str, List[Dict[str, Any]], str]:
    target_category = resolve_music_category(category, detected_expression)
    lang_label, is_supported_lang = resolve_language_filter(language)

    if not is_supported_lang:
        return (
            target_category,
            lang_label,
            [],
            "Only Telugu, Hindi, and Tamil songs are supported in MoodMirror AI.",
        )

    target_languages: Tuple[str, ...] = (
        ALLOWED_LANGUAGES if lang_label == "All Languages" else (lang_label,)
    )
    clean_query = (search_query or "").strip()

    # Build candidate pool from verified Telugu/Hindi/Tamil catalog
    selected_entries: List[Tuple[str, Dict[str, str], str]] = []
    if clean_query:
        q_norm = _norm_text(clean_query)
        q_tokens = _tokens(clean_query)
        # Prefer matches in active mood first, then across all curated Telugu/Hindi/Tamil songs
        all_candidates: List[Tuple[str, Dict[str, str], str]] = []
        lang_map = CURATED_MUSIC_CATALOG.get(target_category, {})
        for lang in target_languages:
            for item in lang_map.get(lang, []):
                all_candidates.append((lang, item, target_category))
        for mood_name, other_map in CURATED_MUSIC_CATALOG.items():
            if mood_name == target_category:
                continue
            for lang in target_languages:
                for item in other_map.get(lang, []):
                    all_candidates.append((lang, item, mood_name))

        for lang, item, mood_name in all_candidates:
            haystack = _norm_text(
                f"{item['song_title']} {item['artist']} {item['album_name']} {lang} {mood_name}"
            )
            if q_norm in haystack or (q_tokens and all(t in haystack for t in q_tokens)):
                selected_entries.append((lang, item, mood_name))
        selected_entries = _interleave_by_language(selected_entries, target_languages)[:9]
    else:
        lang_map = CURATED_MUSIC_CATALOG.get(target_category, CURATED_MUSIC_CATALOG["Relaxing"])
        pool: List[Tuple[str, Dict[str, str], str]] = []
        for lang in target_languages:
            for item in lang_map.get(lang, []):
                pool.append((lang, item, target_category))
        max_items = 9 if lang_label == "All Languages" else 6
        selected_entries = _interleave_by_language(pool, target_languages)[:max_items]

    async with httpx.AsyncClient(timeout=8.0) as client:
        resolved_tracks: List[Dict[str, Any]] = []
        if selected_entries:
            resolved_tracks = await asyncio.gather(
                *[
                    _resolve_curated_song(client, item, lang, mood_name)
                    for lang, item, mood_name in selected_entries
                ]
            )

        # Supplement search results with live verified Telugu/Hindi/Tamil iTunes India search
        if clean_query and settings.ENABLE_ITUNES_SEARCH and len(resolved_tracks) < 8:
            live_matches = await _search_verified_itunes(
                client=client,
                search_query=clean_query,
                target_languages=target_languages,
                mood_category=target_category,
                limit=8 - len(resolved_tracks),
            )
            existing_keys = {
                (_norm_text(t["song_title"]), _norm_text(t["artist"])) for t in resolved_tracks
            }
            for live in live_matches:
                k = (_norm_text(live["song_title"]), _norm_text(live["artist"]))
                if k not in existing_keys:
                    existing_keys.add(k)
                    resolved_tracks.append(live)

    # Final strict language enforcement guard: never return English or unverified-language songs
    verified_only = [t for t in resolved_tracks if t.get("language") in target_languages]

    live_count = sum(1 for t in verified_only if t.get("source") == "itunes-api")
    lang_scope = "Telugu, Hindi & Tamil" if lang_label == "All Languages" else lang_label
    if clean_query and not verified_only:
        note = f"No verified {lang_scope} songs matched '{clean_query}'. English and other-language tracks are excluded."
    elif live_count > 0:
        note = (
            f"Verified {lang_scope} songs for {target_category} with official iTunes album art, "
            "album titles, and 30-second previews."
        )
    else:
        note = (
            f"Curated {lang_scope} songs for {target_category} "
            "(live album covers & previews load automatically when iTunes Search is reachable)."
        )

    return target_category, lang_label, verified_only, note


def recommend_activities(
    target_mood: Optional[str] = None,
    preferred_categories: Optional[List[str]] = None,
) -> List[Dict[str, str]]:
    mood = target_mood or "Neutral"
    prefs = {c.lower() for c in (preferred_categories or [])}

    def score_activity(item: Dict[str, str]) -> int:
        s = 0
        if item["suggested_mood"].lower() == mood.lower():
            s += 3
        if item["category"].lower() in prefs:
            s += 2
        return s

    ranked = sorted(ACTIVITY_CATALOG, key=score_activity, reverse=True)
    return ranked[:6]

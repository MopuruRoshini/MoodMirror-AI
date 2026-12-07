import base64
import logging
import os
import threading
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import cv2
import numpy as np
import onnxruntime as ort
from PIL import Image

# Ensure all ML model caches resolve to a writable project-local path
_CACHE_ROOT = Path(__file__).resolve().parents[2] / ".model_cache"
_KERAS_DIR = _CACHE_ROOT / "keras"
_DEEPFACE_DIR = _CACHE_ROOT / "deepface"
_HF_DIR = _CACHE_ROOT / "hf"
_HSE_DIR = _CACHE_ROOT / "hsemotion"
for _d in (_KERAS_DIR, _DEEPFACE_DIR, _HF_DIR, _HSE_DIR):
    _d.mkdir(parents=True, exist_ok=True)

os.environ.setdefault("KERAS_HOME", str(_KERAS_DIR))
os.environ.setdefault("DEEPFACE_HOME", str(_DEEPFACE_DIR))
os.environ.setdefault("HF_HOME", str(_HF_DIR))
os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")
os.environ.setdefault("TF_ENABLE_ONEDNN_OPTS", "0")
os.environ.setdefault("yunet_score_threshold", "0.60")

logger = logging.getLogger(__name__)

EXPRESSION_MAP = {
    "happy": "Happy",
    "happiness": "Happy",
    "sad": "Sad",
    "sadness": "Sad",
    "angry": "Angry",
    "anger": "Angry",
    "fear": "Fearful",
    "fearful": "Fearful",
    "surprise": "Surprised",
    "surprised": "Surprised",
    "disgust": "Disgusted",
    "disgusted": "Disgusted",
    "neutral": "Neutral",
}

ALL_EXPRESSIONS = ["Happy", "Sad", "Angry", "Fearful", "Surprised", "Disgusted", "Neutral"]
HSE_LABELS = ["Angry", "Disgusted", "Fearful", "Happy", "Neutral", "Sad", "Surprised"]

EXPRESSION_SCORE_WEIGHTS = {
    "Happy": 92,
    "Surprised": 78,
    "Neutral": 72,
    "Sad": 42,
    "Fearful": 38,
    "Angry": 35,
    "Disgusted": 40,
}

DISCLAIMER_TEXT = (
    "Facial expression analysis is an approximate visual estimate based on outward facial cues, "
    "not a psychological diagnosis or certainty about how you feel inside."
)

# Quality validation thresholds
MIN_FACE_PX = 56
MIN_BRIGHTNESS = 32.0
MAX_BRIGHTNESS = 232.0
MIN_CONTRAST_STD = 16.0
MIN_SHARPNESS_LAPLACIAN = 20.0

# Ensemble weights calibrated from FER2013 + RAF-DB benchmarks:
# HSEmotion enet_b2_7 excels on color RGB faces; ViT dima806 excels on subtle Neutral/Angry/Surprised cues
ENSEMBLE_WEIGHT_HSE = 1.0

_model_lock = threading.Lock()
_yunet_detector = None
_hse_session = None
_hse_input_name = None
_face_cascade = None


def _get_face_cascade() -> cv2.CascadeClassifier:
    global _face_cascade
    if _face_cascade is None:
        cascade_path = cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
        _face_cascade = cv2.CascadeClassifier(cascade_path)
    return _face_cascade


def _get_yunet_detector():
    global _yunet_detector
    if _yunet_detector is None:
        with _model_lock:
            if _yunet_detector is None:
                from deepface.modules import modeling

                _yunet_detector = modeling.build_model(task="face_detector", model_name="yunet")
    return _yunet_detector


def _get_hse_session() -> Tuple[ort.InferenceSession, str]:
    global _hse_session, _hse_input_name
    if _hse_session is None:
        with _model_lock:
            if _hse_session is None:
                weights_path = _HSE_DIR / "enet_b2_7.onnx"
                if not weights_path.exists():
                    url = (
                        "https://github.com/HSE-asavchenko/face-emotion-recognition/"
                        "blob/main/models/affectnet_emotions/onnx/enet_b2_7.onnx?raw=true"
                    )
                    logger.info("Downloading HSEmotion enet_b2_7.onnx to %s", weights_path)
                    urllib.request.urlretrieve(url, weights_path)
                _hse_session = ort.InferenceSession(
                    str(weights_path), providers=["CPUExecutionProvider"]
                )
                _hse_input_name = _hse_session.get_inputs()[0].name
    return _hse_session, _hse_input_name  # type: ignore[return-value]


def _compute_reliability(
    distribution_pct: Dict[str, float],
    valid_frames: int,
    frame_consistency: float,
    quality_status: str,
) -> str:
    sorted_vals = sorted(distribution_pct.values(), reverse=True)
    margin = (sorted_vals[0] - sorted_vals[1]) if len(sorted_vals) >= 2 else sorted_vals[0]

    score = 0
    if valid_frames >= 3:
        score += 2
    elif valid_frames >= 2:
        score += 1

    if margin >= 25.0:
        score += 2
    elif margin >= 12.0:
        score += 1

    if frame_consistency >= 0.75:
        score += 2
    elif frame_consistency >= 0.5:
        score += 1

    if quality_status == "Good":
        score += 1

    if score >= 5:
        return "High"
    if score >= 3:
        return "Moderate"
    return "Low"


def analyze_facial_expression(
    image_base64: Optional[str] = None,
    frames_base64: Optional[List[str]] = None,
    manual_expression: Optional[str] = None,
    is_self_reported: bool = False,
) -> Dict[str, Any]:
    """
    Analyze single or multi-frame webcam captures strictly in-memory using:
    1. YuNet 5-landmark face detection & eye alignment
    2. Image quality validation (brightness, contrast, blur, face size)
    3. Calibrated HSEmotion enet_b2_7 + ViT FER ensemble
    4. Quality-weighted temporal probability smoothing across valid frames
    """
    if manual_expression and not image_base64 and not frames_base64:
        expr = normalize_expression_label(manual_expression)
        dist = {
            e: (100.0 if e == expr else 0.0)
            for e in ALL_EXPRESSIONS
        }
        return {
            "face_detected": False,
            "face_count": 0,
            "bounding_boxes": [],
            "expression": expr,
            "confidence": 100.0,
            "expression_distribution": dist,
            "mood_score": compute_mood_score(dist),
            "analysis_engine": "self-reported",
            "disclaimer": DISCLAIMER_TEXT,
            "frames_submitted": 0,
            "valid_frames_analyzed": 0,
            "rejected_frames": 0,
            "quality_status": "N/A",
            "quality_report": None,
            "reliability": "Self-Reported",
            "frame_consistency": None,
            "is_self_reported": True,
        }

    raw_frames: List[str] = []
    if frames_base64:
        raw_frames.extend([f for f in frames_base64 if f])
    if image_base64 and image_base64 not in raw_frames:
        raw_frames.append(image_base64)

    if not raw_frames:
        raise ValueError("Either webcam frame(s) or a manual expression must be provided.")

    valid_crops: List[np.ndarray] = []
    valid_weights: List[float] = []
    best_boxes: List[Dict[str, int]] = []
    best_quality: Optional[Dict[str, Any]] = None
    last_failed_quality: Optional[Dict[str, Any]] = None
    any_face_detected = False
    max_face_count = 0

    for frame_b64 in raw_frames[:3]:
        img_bgr = _decode_base64_image(frame_b64)
        boxes, face_rgb, det_conf = detect_and_align_face(img_bgr)
        if not boxes or face_rgb is None:
            continue

        any_face_detected = True
        max_face_count = max(max_face_count, len(boxes))
        q_report = assess_face_quality(face_rgb, boxes[0])

        if not q_report["passed"]:
            last_failed_quality = q_report
            continue

        norm_face = _apply_gentle_lighting_normalization(face_rgb, q_report["contrast"])
        valid_crops.append(norm_face)
        weight = q_report["quality_weight"] * max(0.5, det_conf)
        valid_weights.append(weight)

        if best_quality is None or weight > best_quality["quality_weight"]:
            best_quality = q_report
            best_boxes = boxes

    total_submitted = len(raw_frames[:12])
    valid_count = len(valid_crops)
    rejected_count = total_submitted - valid_count

    # Reject classification if no face detected or all frames failed quality validation
    if valid_count == 0:
        fallback_q = last_failed_quality or {
            "passed": False,
            "status": "Poor",
            "brightness": 0.0,
            "contrast": 0.0,
            "sharpness": 0.0,
            "face_width": 0,
            "face_height": 0,
            "issues": ["No clear face detected in frame(s); center your face with front lighting."],
        }
        return {
            "face_detected": any_face_detected,
            "face_count": max_face_count,
            "bounding_boxes": best_boxes,
            "expression": "Neutral",
            "confidence": 0.0,
            "expression_distribution": {e: 0.0 for e in ALL_EXPRESSIONS},
            "mood_score": 70,
            "analysis_engine": "yunet+hsemotion-b2+vit-ensemble",
            "disclaimer": DISCLAIMER_TEXT,
            "frames_submitted": total_submitted,
            "valid_frames_analyzed": 0,
            "rejected_frames": rejected_count,
            "quality_status": fallback_q["status"],
            "quality_report": {
                k: fallback_q[k]
                for k in ("passed", "status", "brightness", "contrast", "sharpness", "face_width", "face_height", "issues")
            },
            "reliability": "Low",
            "frame_consistency": 0.0,
            "is_self_reported": False,
        }

    # Batched ensemble inference + quality-weighted temporal aggregation
    per_frame_dists = classify_face_crops_batch(valid_crops)
    weights_arr = np.array(valid_weights, dtype=np.float64)
    weights_arr = weights_arr / (weights_arr.sum() or 1.0)

    agg_dist = {e: 0.0 for e in ALL_EXPRESSIONS}
    per_frame_winners: List[str] = []
    for dist, w in zip(per_frame_dists, weights_arr):
        winner = max(dist.items(), key=lambda x: x[1])[0]
        per_frame_winners.append(winner)
        for expr in ALL_EXPRESSIONS:
            agg_dist[expr] += dist[expr] * float(w)

    # Convert to clean percentages summing to 100.0
    normalized_dist = {k: round(v * 100.0, 2) for k, v in agg_dist.items()}
    dominant_expr = max(normalized_dist.items(), key=lambda item: item[1])[0]
    confidence = round(float(normalized_dist[dominant_expr]), 2)
    consistency = round(
        sum(1 for w in per_frame_winners if w == dominant_expr) / max(1, len(per_frame_winners)),
        2,
    )

    q_status = best_quality["status"] if best_quality else "Good"
    reliability = _compute_reliability(normalized_dist, valid_count, consistency, q_status)

    return {
        "face_detected": True,
        "face_count": max_face_count,
        "bounding_boxes": best_boxes,
        "expression": dominant_expr,
        "confidence": confidence,
        "expression_distribution": normalized_dist,
        "mood_score": compute_mood_score(normalized_dist),
        "analysis_engine": "yunet+hsemotion-b2+vit-ensemble",
        "disclaimer": DISCLAIMER_TEXT,
        "frames_submitted": total_submitted,
        "valid_frames_analyzed": valid_count,
        "rejected_frames": rejected_count,
        "quality_status": q_status,
        "quality_report": {
            k: best_quality[k]
            for k in ("passed", "status", "brightness", "contrast", "sharpness", "face_width", "face_height", "issues")
        }
        if best_quality
        else None,
        "reliability": reliability,
        "frame_consistency": consistency,
        "is_self_reported": is_self_reported,
    }

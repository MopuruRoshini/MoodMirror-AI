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
import torch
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
ENSEMBLE_WEIGHT_HSE = 0.55
ENSEMBLE_WEIGHT_VIT = 0.45

_model_lock = threading.Lock()
_yunet_detector = None
_hse_session = None
_hse_input_name = None
_vit_processor = None
_vit_model = None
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


def _get_vit_model():
    global _vit_processor, _vit_model
    if _vit_model is None:
        with _model_lock:
            if _vit_model is None:
                from transformers import AutoImageProcessor, AutoModelForImageClassification

                model_id = "dima806/facial_emotions_image_detection"
                # Prefer local cache first so offline/sandbox execution never stalls
                try:
                    _vit_processor = AutoImageProcessor.from_pretrained(model_id, local_files_only=True)
                    _vit_model = AutoModelForImageClassification.from_pretrained(
                        model_id, local_files_only=True
                    ).eval()
                except Exception:
                    _vit_processor = AutoImageProcessor.from_pretrained(model_id)
                    _vit_model = AutoModelForImageClassification.from_pretrained(model_id).eval()
    return _vit_processor, _vit_model


def normalize_expression_label(raw: str) -> str:
    cleaned = raw.strip().lower()
    if cleaned in EXPRESSION_MAP:
        return EXPRESSION_MAP[cleaned]
    for label in ALL_EXPRESSIONS:
        if label.lower() == cleaned:
            return label
    return "Neutral"


def compute_mood_score(distribution: Dict[str, float]) -> int:
    if not distribution:
        return 70
    total_weight = sum(distribution.values()) or 100.0
    score = sum(
        (val / total_weight) * EXPRESSION_SCORE_WEIGHTS.get(expr, 65)
        for expr, val in distribution.items()
    )
    return max(10, min(98, int(round(score))))


def _decode_base64_image(image_base64: str) -> np.ndarray:
    payload = image_base64.strip()
    if "," in payload and payload.startswith("data:"):
        payload = payload.split(",", 1)[1]
    img_bytes = base64.b64decode(payload)
    arr = np.frombuffer(img_bytes, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None or img.size == 0:
        raise ValueError("Unable to decode image frame.")
    return img


def detect_and_align_face(img_bgr: np.ndarray) -> Tuple[List[Dict[str, int]], Optional[np.ndarray], float]:
    """
    Detect faces using YuNet (with 5-point facial landmarks for eye alignment),
    returning bounding boxes in original image coordinates, the aligned RGB face crop,
    and detector confidence.
    """
    from deepface.modules import detection

    os.environ["yunet_score_threshold"] = "0.60"
    h_img, w_img = img_bgr.shape[:2]

    try:
        extracted = detection.extract_faces(
            img_path=img_bgr,
            detector_backend="yunet",
            enforce_detection=True,
            align=True,
            expand_percentage=8,
            color_face="rgb",
            normalize_face=False,
        )
    except Exception:
        extracted = []

    if extracted:
        # Sort by face area descending so primary subject comes first
        extracted.sort(
            key=lambda item: int(item["facial_area"].get("w", 0)) * int(item["facial_area"].get("h", 0)),
            reverse=True,
        )
        boxes: List[Dict[str, int]] = []
        for item in extracted:
            area = item["facial_area"]
            bx = max(0, int(area.get("x", 0)))
            by = max(0, int(area.get("y", 0)))
            bw = min(w_img - bx, int(area.get("w", 0)))
            bh = min(h_img - by, int(area.get("h", 0)))
            if bw > 0 and bh > 0:
                boxes.append({"x": bx, "y": by, "w": bw, "h": bh})

        if boxes:
            primary_face_rgb = extracted[0]["face"].astype(np.uint8)
            det_conf = float(extracted[0].get("confidence") or 0.85)
            return boxes, primary_face_rgb, det_conf

    # Fallback: OpenCV Haar only if YuNet returned nothing (e.g. unusual aspect ratio)
    gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
    cascade = _get_face_cascade()
    faces = cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=6, minSize=(MIN_FACE_PX, MIN_FACE_PX))
    if len(faces) > 0:
        sorted_faces = sorted(faces, key=lambda b: int(b[2]) * int(b[3]), reverse=True)
        boxes = [{"x": int(x), "y": int(y), "w": int(w), "h": int(h)} for (x, y, w, h) in sorted_faces]
        p = boxes[0]
        pad_x = int(p["w"] * 0.08)
        pad_y = int(p["h"] * 0.08)
        x1 = max(0, p["x"] - pad_x)
        y1 = max(0, p["y"] - pad_y)
        x2 = min(w_img, p["x"] + p["w"] + pad_x)
        y2 = min(h_img, p["y"] + p["h"] + pad_y)
        crop_bgr = img_bgr[y1:y2, x1:x2]
        if crop_bgr.size > 0:
            return boxes, cv2.cvtColor(crop_bgr, cv2.COLOR_BGR2RGB), 0.70

    return [], None, 0.0


def assess_face_quality(
    face_rgb: np.ndarray,
    box: Dict[str, int],
) -> Dict[str, Any]:
    """
    Evaluate brightness, contrast, Laplacian sharpness, and face dimensions.
    Reject frames that are too dark, overexposed, blurry, low-contrast, or too small.
    """
    fh, fw = int(box["h"]), int(box["w"])
    ycrcb = cv2.cvtColor(face_rgb, cv2.COLOR_RGB2YCrCb)
    luminance = ycrcb[:, :, 0].astype(np.float32)

    brightness = float(np.mean(luminance))
    contrast = float(np.std(luminance))
    gray = cv2.cvtColor(face_rgb, cv2.COLOR_RGB2GRAY)
    sharpness = float(cv2.Laplacian(gray, cv2.CV_64F).var())

    issues: List[str] = []
    if fw < MIN_FACE_PX or fh < MIN_FACE_PX:
        issues.append(f"Face too small ({fw}x{fh}px; move closer to camera)")
    if brightness < MIN_BRIGHTNESS:
        issues.append("Frame too dark; increase front lighting")
    elif brightness > MAX_BRIGHTNESS:
        issues.append("Frame overexposed; reduce direct glare")
    if contrast < MIN_CONTRAST_STD:
        issues.append("Low facial contrast; avoid strong backlighting")
    if sharpness < MIN_SHARPNESS_LAPLACIAN:
        issues.append("Image too blurry; hold steady during scan")

    passed = len(issues) == 0
    if not passed:
        status = "Poor"
    elif brightness < 55 or contrast < 26 or sharpness < 45:
        status = "Fair"
    else:
        status = "Good"

    # Weighted quality score in [0.1, 1.0] for temporal aggregation
    q_score = (
        0.4 * min(1.0, sharpness / 120.0)
        + 0.35 * min(1.0, contrast / 55.0)
        + 0.25 * (1.0 - min(1.0, abs(brightness - 128.0) / 110.0))
    )

    return {
        "passed": passed,
        "status": status,
        "brightness": round(brightness, 1),
        "contrast": round(contrast, 1),
        "sharpness": round(sharpness, 1),
        "face_width": fw,
        "face_height": fh,
        "issues": issues,
        "quality_weight": max(0.1, float(q_score)),
    }


def _apply_gentle_lighting_normalization(face_rgb: np.ndarray, contrast: float) -> np.ndarray:
    """Apply subtle CLAHE on LAB L-channel only when contrast is moderately low."""
    if contrast >= 34.0:
        return face_rgb
    lab = cv2.cvtColor(face_rgb, cv2.COLOR_RGB2LAB)
    l_chan, a_chan, b_chan = cv2.split(lab)
    clahe = cv2.createCLAHE(clipLimit=1.8, tileGridSize=(8, 8))
    l_norm = clahe.apply(l_chan)
    merged = cv2.merge((l_norm, a_chan, b_chan))
    return cv2.cvtColor(merged, cv2.COLOR_LAB2RGB)


def _predict_hse_batch(faces_rgb: List[np.ndarray]) -> List[Dict[str, float]]:
    sess, inp_name = _get_hse_session()
    blobs = []
    for rgb in faces_rgb:
        x = cv2.resize(rgb, (260, 260), interpolation=cv2.INTER_CUBIC).astype(np.float32) / 255.0
        x[..., 0] = (x[..., 0] - 0.485) / 0.229
        x[..., 1] = (x[..., 1] - 0.456) / 0.224
        x[..., 2] = (x[..., 2] - 0.406) / 0.225
        blobs.append(x.transpose(2, 0, 1))
    logits = sess.run(None, {inp_name: np.stack(blobs, axis=0)})[0]
    outputs: List[Dict[str, float]] = []
    for row in logits:
        e = np.exp(row - np.max(row))
        probs = e / e.sum()
        outputs.append({HSE_LABELS[i]: float(probs[i]) for i in range(7)})
    return outputs


def _predict_vit_batch(faces_rgb: List[np.ndarray]) -> List[Dict[str, float]]:
    processor, model = _get_vit_model()
    pil_images = [Image.fromarray(rgb) for rgb in faces_rgb]
    inputs = processor(images=pil_images, return_tensors="pt")
    with torch.no_grad():
        probs_batch = torch.softmax(model(**inputs).logits, dim=-1).cpu().numpy()

    id2label = model.config.id2label
    outputs: List[Dict[str, float]] = []
    for row in probs_batch:
        dist = {lbl: 0.0 for lbl in ALL_EXPRESSIONS}
        for idx, val in enumerate(row):
            mapped = normalize_expression_label(str(id2label[idx]))
            dist[mapped] += float(val)
        outputs.append(dist)
    return outputs


def classify_face_crops_batch(faces_rgb: List[np.ndarray]) -> List[Dict[str, float]]:
    """
    Run calibrated ensemble inference (0.55 * HSEmotion enet_b2_7 + 0.45 * ViT dima806)
    on a batch of aligned RGB face crops.
    """
    if not faces_rgb:
        return []
    hse_list = _predict_hse_batch(faces_rgb)
    vit_list = _predict_vit_batch(faces_rgb)
    fused_list: List[Dict[str, float]] = []
    for hse_p, vit_p in zip(hse_list, vit_list):
        fused = {
            lbl: ENSEMBLE_WEIGHT_HSE * hse_p[lbl] + ENSEMBLE_WEIGHT_VIT * vit_p[lbl]
            for lbl in ALL_EXPRESSIONS
        }
        total = sum(fused.values()) or 1.0
        fused_list.append({k: v / total for k, v in fused.items()})
    return fused_list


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

    for frame_b64 in raw_frames[:12]:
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

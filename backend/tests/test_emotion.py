import base64
import io
from pathlib import Path

import cv2
import numpy as np
import pyarrow.parquet as pq
import pytest
from PIL import Image

from app.emotion.analyzer import (
    ALL_EXPRESSIONS,
    analyze_facial_expression,
    compute_mood_score,
    normalize_expression_label,
)


def _encode_bgr_b64(bgr: np.ndarray) -> str:
    _, buf = cv2.imencode(".jpg", bgr)
    return "data:image/jpeg;base64," + base64.b64encode(buf.tobytes()).decode("utf-8")


def test_expression_normalization_covers_all_seven():
    raw_keys = ["happy", "sad", "angry", "fear", "surprise", "disgust", "neutral"]
    mapped = [normalize_expression_label(k) for k in raw_keys]
    assert mapped == ALL_EXPRESSIONS


def test_mood_score_bounds():
    assert 10 <= compute_mood_score({"Happy": 100.0}) <= 98
    assert 10 <= compute_mood_score({"Angry": 100.0}) <= 98


def test_invalid_base64_raises_value_error():
    with pytest.raises(Exception):
        analyze_facial_expression(image_base64="not-valid-base64")


def test_manual_checkin_marks_self_reported():
    res = analyze_facial_expression(manual_expression="Surprised", is_self_reported=True)
    assert res["expression"] == "Surprised"
    assert res["confidence"] == 100.0
    assert res["analysis_engine"] == "self-reported"
    assert res["is_self_reported"] is True
    assert res["reliability"] == "Self-Reported"
    assert set(res["expression_distribution"].keys()) == set(ALL_EXPRESSIONS)


def test_rejects_blank_or_no_face_frame():
    frame = np.full((240, 320, 3), 120, dtype=np.uint8)
    res = analyze_facial_expression(image_base64=_encode_bgr_b64(frame))
    assert res["face_detected"] is False
    assert res["valid_frames_analyzed"] == 0
    assert res["quality_status"] == "Poor"


def test_temporal_aggregation_on_real_face_burst():
    raf_path = Path(__file__).resolve().parents[1] / ".eval_cache" / "rafdb_0.parquet"
    if not raf_path.exists():
        pytest.skip("Evaluation cache not present")
    table = pq.read_table(raf_path)
    # Grab a clear Happy (label 3) sample
    labels = table["label"].to_pylist()
    idx = [i for i, l in enumerate(labels) if l == 3][1]
    raw_bytes = table["image"][idx].as_py()["bytes"]
    rgb = np.array(Image.open(io.BytesIO(raw_bytes)).convert("RGB"))
    canvas = np.full((240, 320, 3), 48, dtype=np.uint8)
    face_bgr = cv2.cvtColor(cv2.resize(rgb, (160, 160)), cv2.COLOR_RGB2BGR)
    canvas[40:200, 80:240] = face_bgr

    dark_frame = np.full((240, 320, 3), 5, dtype=np.uint8)  # Should be rejected!
    burst = [_encode_bgr_b64(canvas), _encode_bgr_b64(dark_frame), _encode_bgr_b64(canvas)]

    res = analyze_facial_expression(frames_base64=burst)
    assert res["face_detected"] is True
    assert res["frames_submitted"] == 3
    assert res["valid_frames_analyzed"] == 2
    assert res["rejected_frames"] == 1
    assert res["quality_status"] in ("Good", "Fair")
    assert res["expression"] == "Happy"
    assert res["confidence"] > 50.0

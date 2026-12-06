"""
Final Evaluation Script for MoodMirror AI Facial Expression Recognition Pipeline.

Measures the updated production `analyze_facial_expression` pipeline (YuNet + Eye Alignment +
Image Quality Gate + Calibrated HSEmotion enet_b2_7 + ViT dima806 Ensemble) on:
1. RAF-DB Real-World RGB faces embedded in 320x240 webcam frames (180 samples, 30/class across 6 classes)
2. FER2013 Test faces embedded in 240x240 webcam frames (210 samples, 30/class across all 7 classes)
3. Temporal multi-frame aggregation simulation (3 jittered/noisy frames per subject)

Outputs Accuracy, Macro Precision/Recall/F1, 7x7 Confusion Matrix, and key confusion pairs:
- Happy <-> Surprised
- Angry <-> Neutral
- Sad <-> Neutral
"""

import base64
import io
import os
import sys
import time
from pathlib import Path
from typing import Dict, List, Tuple

import cv2
import numpy as np
import pyarrow.parquet as pq
from PIL import Image
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    precision_recall_fscore_support,
)

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

os.environ.setdefault("HF_HUB_OFFLINE", "1")

from app.emotion.analyzer import (  # noqa: E402
    ALL_EXPRESSIONS,
    _apply_gentle_lighting_normalization,
    _decode_base64_image,
    analyze_facial_expression,
    assess_face_quality,
    classify_face_crops_batch,
    detect_and_align_face,
)

LABELS_7 = ["Angry", "Disgusted", "Fearful", "Happy", "Neutral", "Sad", "Surprised"]
IDX_TO_LABEL = {
    0: "Angry",
    1: "Disgusted",
    2: "Fearful",
    3: "Happy",
    4: "Neutral",
    5: "Sad",
    6: "Surprised",
}


def load_balanced_fer2013(per_class: int = 30) -> List[Tuple[np.ndarray, str]]:
    table = pq.read_table(ROOT / ".eval_cache" / "fer2013test.parquet")
    labels = table["label"].to_pylist()
    images = table["image"]
    buckets: Dict[str, List[np.ndarray]] = {lbl: [] for lbl in LABELS_7}
    for i, lbl_idx in enumerate(labels):
        lbl = IDX_TO_LABEL[lbl_idx]
        if len(buckets[lbl]) >= per_class:
            continue
        raw_bytes = images[i].as_py()["bytes"]
        pil_img = Image.open(io.BytesIO(raw_bytes)).convert("RGB")
        buckets[lbl].append(np.array(pil_img))
        if all(len(v) >= per_class for v in buckets.values()):
            break
    return [(arr, lbl) for lbl in LABELS_7 for arr in buckets[lbl]]


def load_balanced_rafdb(per_class: int = 30) -> List[Tuple[np.ndarray, str]]:
    buckets: Dict[str, List[np.ndarray]] = {}
    for fname in ("rafdb_0.parquet", "rafdb_1.parquet", "rafdb_2.parquet"):
        path = ROOT / ".eval_cache" / fname
        if not path.exists():
            continue
        table = pq.read_table(path)
        labels = table["label"].to_pylist()
        images = table["image"]
        for i, lbl_idx in enumerate(labels):
            lbl = IDX_TO_LABEL[lbl_idx]
            buckets.setdefault(lbl, [])
            if len(buckets[lbl]) >= per_class:
                continue
            raw_bytes = images[i].as_py()["bytes"]
            pil_img = Image.open(io.BytesIO(raw_bytes)).convert("RGB")
            buckets[lbl].append(np.array(pil_img))
    return [(arr, lbl) for lbl in sorted(buckets.keys()) for arr in buckets[lbl]]


def embed_in_webcam_canvas(face_rgb: np.ndarray, face_size: int = 160, brightness_shift: int = 0) -> str:
    canvas = np.full((240, 320, 3), 42, dtype=np.uint8)
    for y in range(240):
        canvas[y, :, :] = (32 + y // 12, 36 + y // 14, 48 + y // 10)
    resized = cv2.resize(face_rgb, (face_size, face_size), interpolation=cv2.INTER_CUBIC)
    bgr = cv2.cvtColor(resized, cv2.COLOR_RGB2BGR)
    if brightness_shift != 0:
        bgr = np.clip(bgr.astype(np.int16) + brightness_shift, 0, 255).astype(np.uint8)
    x0 = (320 - face_size) // 2
    y0 = (240 - face_size) // 2
    canvas[y0 : y0 + face_size, x0 : x0 + face_size] = bgr
    _, buf = cv2.imencode(".jpg", canvas, [cv2.IMWRITE_JPEG_QUALITY, 92])
    return "data:image/jpeg;base64," + base64.b64encode(buf.tobytes()).decode("utf-8")


def print_metrics(name: str, y_true: List[str], y_pred: List[str], labels: List[str], elapsed: float, detected: int, total: int):
    acc = accuracy_score(y_true, y_pred)
    p_macro, r_macro, f1_macro, _ = precision_recall_fscore_support(
        y_true, y_pred, labels=labels, average="macro", zero_division=0
    )
    cm = confusion_matrix(y_true, y_pred, labels=labels)
    print(f"\n==================== {name} ====================", flush=True)
    print(f"Samples: {total} | Validated & Classified: {detected}/{total} ({100*detected/max(1,total):.1f}%) | Time: {elapsed:.2f}s ({1000*elapsed/max(1,total):.1f} ms/sample)", flush=True)
    print(f"Accuracy: {acc*100:.2f}% | Macro Precision: {p_macro*100:.2f}% | Macro Recall: {r_macro*100:.2f}% | Macro F1: {f1_macro*100:.2f}%", flush=True)
    print("\nPer-Class Report:", flush=True)
    print(classification_report(y_true, y_pred, labels=labels, zero_division=0, digits=3), flush=True)
    print("Confusion Matrix (rows=true, cols=pred):", flush=True)
    print("          " + " ".join(f"{l[:5]:>5}" for l in labels), flush=True)
    for idx, row in enumerate(cm):
        print(f"{labels[idx]:<10}" + " ".join(f"{v:>5}" for v in row), flush=True)

    lbl_idx = {l: i for i, l in enumerate(labels)}
    def pair_conf(a: str, b: str):
        if a in lbl_idx and b in lbl_idx:
            i, j = lbl_idx[a], lbl_idx[b]
            print(f"  Confusion {a}->{b}: {cm[i, j]} | {b}->{a}: {cm[j, i]}", flush=True)

    print("Key Pair Confusions:", flush=True)
    pair_conf("Happy", "Surprised")
    pair_conf("Angry", "Neutral")
    pair_conf("Sad", "Neutral")


def evaluate_production_pipeline(samples: List[Tuple[np.ndarray, str]], labels: List[str], name: str, temporal: bool = False):
    """
    Evaluate the exact production stages:
    detect_and_align_face -> assess_face_quality -> _apply_gentle_lighting_normalization -> classify_face_crops_batch
    (batched in chunks of 32 for fast evaluation runtime).
    """
    t0 = time.perf_counter()
    if temporal:
        y_true, y_pred = [], []
        valid_cnt = 0
        for face_rgb, true_lbl in samples:
            frames = [
                embed_in_webcam_canvas(face_rgb, face_size=160, brightness_shift=-6),
                embed_in_webcam_canvas(face_rgb, face_size=160, brightness_shift=0),
                embed_in_webcam_canvas(face_rgb, face_size=164, brightness_shift=6),
            ]
            res = analyze_facial_expression(frames_base64=frames)
            if res["valid_frames_analyzed"] > 0:
                valid_cnt += 1
            y_true.append(true_lbl)
            y_pred.append(res["expression"])
        elapsed = time.perf_counter() - t0
        print_metrics(name, y_true, y_pred, labels, elapsed, valid_cnt, len(samples))
        return

    y_true = [lbl for _, lbl in samples]
    valid_indices = []
    valid_crops = []
    for idx, (face_rgb, _) in enumerate(samples):
        frame_b64 = embed_in_webcam_canvas(face_rgb, face_size=160)
        img_bgr = _decode_base64_image(frame_b64)
        boxes, crop_rgb, _ = detect_and_align_face(img_bgr)
        if not boxes or crop_rgb is None:
            continue
        q = assess_face_quality(crop_rgb, boxes[0])
        if not q["passed"]:
            continue
        valid_indices.append(idx)
        valid_crops.append(_apply_gentle_lighting_normalization(crop_rgb, q["contrast"]))

    preds_map: Dict[int, str] = {}
    for start in range(0, len(valid_crops), 32):
        batch_dists = classify_face_crops_batch(valid_crops[start : start + 32])
        for offset, dist in enumerate(batch_dists):
            sample_idx = valid_indices[start + offset]
            preds_map[sample_idx] = max(dist.items(), key=lambda x: x[1])[0]

    y_pred = [preds_map.get(i, "Neutral") for i in range(len(samples))]
    elapsed = time.perf_counter() - t0
    print_metrics(name, y_true, y_pred, labels, elapsed, len(valid_indices), len(samples))


if __name__ == "__main__":
    print("Loading evaluation datasets...", flush=True)
    raf = load_balanced_rafdb(per_class=30)
    raf_labels = sorted(list({lbl for _, lbl in raf}))
    fer = load_balanced_fer2013(per_class=30)

    # Warm up models before timing inference
    _ = analyze_facial_expression(image_base64=embed_in_webcam_canvas(raf[0][0], 160))

    evaluate_production_pipeline(raf, raf_labels, "UPDATED PIPELINE (RAF-DB RGB + Webcam Frame)", temporal=False)
    evaluate_production_pipeline(fer, LABELS_7, "UPDATED PIPELINE (FER2013 + Webcam Frame)", temporal=False)
    raf_balanced_60 = load_balanced_rafdb(per_class=10)
    evaluate_production_pipeline(raf_balanced_60, raf_labels, "UPDATED TEMPORAL 3-FRAME BURST (RAF-DB Balanced 60)", temporal=True)

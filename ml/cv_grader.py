"""
Engine 2: Computer Vision Potato Crate Defect & Grade Inspector
Real OpenCV HSV/LAB segmentation pipeline measuring:
- Tuber count & size distribution / uniformity (mm proxy)
- Greening (solanine chlorophyll accumulation %)
- Soft-rot / bruising dark lesion %
- Sprouting edge-protrusion risk
Produces an annotated base64 PNG overlay plus grade/quality multiplier feeding Engines 1 & 3.
"""

from __future__ import annotations

import base64
from pathlib import Path
from typing import Dict, Any, List

import cv2
import numpy as np


def _safe_decode(image_bytes: bytes) -> np.ndarray:
    arr = np.frombuffer(image_bytes, dtype=np.uint8)
    try:
        img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    except cv2.error as exc:
        raise ValueError("Could not decode image bytes. Upload a valid PNG/JPEG photo.") from exc
    if img is None:
        raise ValueError("Could not decode image bytes. Upload a valid PNG/JPEG photo.")
    h, w = img.shape[:2]
    if h < 32 or w < 32:
        raise ValueError("Image is too small. Upload a clear crate photo (at least 32x32 px).")
    max_dim = max(h, w)
    if max_dim > 960:
        scale = 960.0 / max_dim
        img = cv2.resize(img, (max(1, int(w * scale)), max(1, int(h * scale))))
    return img


def inspect_crate_image(image_bytes: bytes) -> Dict[str, Any]:
    img = _safe_decode(image_bytes)
    h, w = img.shape[:2]
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB)

    # 1. Foreground tuber mask (warm ochre/brown + greened + pale sprout pixels brighter than dark crate bg)
    v_ch = hsv[:, :, 2]
    s_ch = hsv[:, :, 1]
    hue_ch = hsv[:, :, 0]
    l_ch = lab[:, :, 0]

    # Segment tubers distinctly from dark wood/slate background
    tuber_mask = ((v_ch > 78) & (s_ch > 24)) | ((hue_ch >= 28) & (hue_ch <= 86) & (v_ch > 65))
    tuber_mask = tuber_mask.astype(np.uint8) * 255

    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
    tuber_mask = cv2.morphologyEx(tuber_mask, cv2.MORPH_CLOSE, kernel, iterations=2)
    tuber_mask = cv2.morphologyEx(tuber_mask, cv2.MORPH_OPEN, kernel, iterations=1)

    total_tuber_px = int(np.count_nonzero(tuber_mask))
    if total_tuber_px < 1200:
        # Fallback gentler threshold for unusually bright/washed-out phone photos
        tuber_mask = (l_ch > 75).astype(np.uint8) * 255
        total_tuber_px = max(1, int(np.count_nonzero(tuber_mask)))

    # 2. Fill interior holes per tuber contour so dark rot lesions inside a potato remain inside analysis mask
    contours_raw, _ = cv2.findContours(tuber_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    filled_mask = np.zeros_like(tuber_mask)
    valid_contours = [c for c in contours_raw if cv2.contourArea(c) >= 650]
    cv2.drawContours(filled_mask, valid_contours, -1, 255, thickness=cv2.FILLED)

    filled_px = max(1, int(np.count_nonzero(filled_mask)))

    # 3. Greening / Solanine mask (chlorophyll hue ~32..85 in OpenCV 0..179 scale)
    green_mask = (
        (filled_mask > 0)
        & (hue_ch >= 32)
        & (hue_ch <= 85)
        & (s_ch >= 68)
        & (v_ch >= 55)
        & (lab[:, :, 1] < 122)  # greenish in LAB a* channel
    ).astype(np.uint8) * 255
    green_mask = cv2.morphologyEx(green_mask, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
    green_px = int(np.count_nonzero(green_mask))
    greening_pct = min(100.0, (green_px / filled_px) * 100.0)

    # 4. Soft-rot / Bruising mask (dark low-luminance lesions INSIDE filled tuber contours)
    rot_mask = (
        (filled_mask > 0)
        & (l_ch < 82)
        & (v_ch < 88)
        & (green_mask == 0)
    ).astype(np.uint8) * 255
    rot_mask = cv2.morphologyEx(rot_mask, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
    rot_px = int(np.count_nonzero(rot_mask))
    rot_pct = min(100.0, (rot_px / filled_px) * 100.0)

    # 5. Sprout detection: pale yellowish-white thin protrusions (high V, lower-mid S, yellow-green hue)
    sprout_mask = (
        (v_ch > 188)
        & (hue_ch >= 22)
        & (hue_ch <= 56)
        & (s_ch >= 20)
        & (s_ch <= 115)
    ).astype(np.uint8) * 255
    # Restrict search slightly dilated around tuber borders where sprouts emerge
    ring = cv2.dilate(filled_mask, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (19, 19)))
    edge_zone = cv2.bitwise_and(ring, cv2.bitwise_not(cv2.erode(filled_mask, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))))
    sprout_candidates = cv2.bitwise_and(sprout_mask, edge_zone)
    sp_contours, _ = cv2.findContours(sprout_candidates, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    sprout_hits = []
    for sc in sp_contours:
        area = cv2.contourArea(sc)
        if 18 <= area <= 420:
            x, y, bw, bh = cv2.boundingRect(sc)
            aspect = max(bw, bh) / max(1.0, min(bw, bh))
            if aspect >= 1.35 or area >= 40:
                sprout_hits.append((x, y, bw, bh))
    sprout_count = len(sprout_hits)
    sprout_pct = min(100.0, (sprout_count / max(1, len(valid_contours))) * 22.0)

    # 6. Tuber sizing & uniformity (proxy mapping pixels -> mm)
    diameters_mm: List[float] = []
    annotated = img.copy()
    defect_boxes = 0

    for idx, c in enumerate(valid_contours):
        area = cv2.contourArea(c)
        eq_diam_px = 2.0 * np.sqrt(area / np.pi)
        diam_mm = float(np.clip(eq_diam_px * 0.72, 22.0, 92.0))
        diameters_mm.append(diam_mm)

        x, y, bw, bh = cv2.boundingRect(c)
        # Check per-tuber defect load
        roi_g = np.count_nonzero(green_mask[y : y + bh, x : x + bw]) / max(1.0, area)
        roi_r = np.count_nonzero(rot_mask[y : y + bh, x : x + bw]) / max(1.0, area)

        color = (34, 197, 94)  # Emerald (BGR: green-ish)
        tag = f"#{idx + 1}"
        if roi_r > 0.08:
            color = (68, 68, 239)  # Crimson
            tag = "ROT"
            defect_boxes += 1
        elif roi_g > 0.11:
            color = (16, 185, 245)  # Amber
            tag = "GREEN"
            defect_boxes += 1

        cv2.rectangle(annotated, (x, y), (x + bw, y + bh), color, 2)
        cv2.putText(annotated, tag, (x + 2, max(16, y - 5)), cv2.FONT_HERSHEY_SIMPLEX, 0.45, color, 1, cv2.LINE_AA)

    # Paint semi-transparent greening & rot defect overlays
    overlay = annotated.copy()
    overlay[green_mask > 0] = (0, 220, 120)
    overlay[rot_mask > 0] = (40, 40, 245)
    cv2.addWeighted(overlay, 0.32, annotated, 0.68, 0, annotated)

    for (x, y, bw, bh) in sprout_hits[:25]:
        cv2.rectangle(annotated, (x - 2, y - 2), (x + bw + 2, y + bh + 2), (0, 240, 255), 2)
        cv2.putText(annotated, "SPROUT", (x, max(14, y - 4)), cv2.FONT_HERSHEY_SIMPLEX, 0.34, (0, 240, 255), 1, cv2.LINE_AA)

    mean_diam = float(np.mean(diameters_mm)) if diameters_mm else 48.0
    std_diam = float(np.std(diameters_mm)) if len(diameters_mm) > 1 else 6.0
    uniformity_pct = float(np.clip(100.0 - (std_diam / max(1.0, mean_diam)) * 180.0, 25.0, 99.0))

    # Composite quality score (0..100)
    quality_score = float(
        np.clip(
            97.0
            - greening_pct * 2.15
            - rot_pct * 4.4
            - sprout_pct * 0.85
            - max(0.0, (82.0 - uniformity_pct) * 0.45),
            18.0,
            98.5,
        )
    )

    if quality_score >= 85.0 and rot_pct < 2.0 and greening_pct < 3.0 and uniformity_pct >= 76.0:
        grade = "Processing-A"
        price_multiplier = 1.08
        recommendation = "Suitable for chips/fries B2B buyers — hold/sell at premium."
    elif quality_score >= 70.0 and rot_pct < 5.0:
        grade = "Table-A"
        price_multiplier = 1.00
        recommendation = "Strong APMC table grade — follow standard FEFO dispatch."
    elif quality_score >= 50.0:
        grade = "Table-B"
        price_multiplier = 0.84
        recommendation = "Early defect signals — prioritize liquidation within 2–3 weeks."
    else:
        grade = "Divert-Starch"
        price_multiplier = 0.62
        recommendation = "High defect/rot load — divert immediately to B2B dehydration/starch floor."

    ok, enc = cv2.imencode(".webp", annotated, [cv2.IMWRITE_WEBP_QUALITY, 82])
    mime = "image/webp"
    if not ok:
        ok, enc = cv2.imencode(".png", annotated)
        mime = "image/png"
    if not ok:
        raise RuntimeError("Failed to encode annotated CV image.")
    b64_img = base64.b64encode(enc.tobytes()).decode("ascii")

    # Size histogram bins for clean UI rendering
    bins = {"Small (<40mm)": 0, "Medium (40-58mm)": 0, "Large (>58mm)": 0}
    for d in diameters_mm:
        if d < 40:
            bins["Small (<40mm)"] += 1
        elif d <= 58:
            bins["Medium (40-58mm)"] += 1
        else:
            bins["Large (>58mm)"] += 1

    return {
        "tubers_detected": len(valid_contours),
        "defect_tubers_flagged": defect_boxes,
        "quality_score": round(quality_score, 1),
        "grade": grade,
        "price_multiplier": price_multiplier,
        "greening_pct": round(greening_pct, 2),
        "rot_bruise_pct": round(rot_pct, 2),
        "sprout_count": sprout_count,
        "sprout_risk_pct": round(sprout_pct, 1),
        "mean_diameter_mm": round(mean_diam, 1),
        "size_uniformity_pct": round(uniformity_pct, 1),
        "size_distribution": [{"bucket": k, "count": v} for k, v in bins.items()],
        "recommendation": recommendation,
        "engine_note": "OpenCV HSV/LAB contour & morphological defect pipeline (YOLOv8-ready hook)",
        "annotated_image_b64": f"data:{mime};base64,{b64_img}",
    }


def inspect_sample_file(path: Path) -> Dict[str, Any]:
    return inspect_crate_image(path.read_bytes())

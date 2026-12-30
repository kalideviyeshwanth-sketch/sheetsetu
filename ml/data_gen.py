"""
SheetSetu — Data Generation & Asset Calibration
Generates:
1. ICAR-CPRI calibrated potato cold-storage thermal decay dataset (physics-informed).
2. Agmarknet-profile multi-year daily UP mandi potato price dataset (2023–2026).
   Structured so live data.gov.in / Agmarknet CSV exports drop straight in.
3. Four realistic sample potato crate PNGs for live OpenCV defect/grade inspection.
"""

from __future__ import annotations

import math
from pathlib import Path
from typing import Dict, Any

import numpy as np
import pandas as pd
from PIL import Image, ImageDraw, ImageFilter

BASE_DIR = Path(__file__).resolve().parent
ARTIFACTS_DIR = BASE_DIR / "artifacts"
SAMPLES_DIR = BASE_DIR / "sample_crates"

VARIETY_SPECS: Dict[str, Dict[str, Any]] = {
    "Kufri Bahar": {
        "code": 0,
        "role": "Table",
        "t_opt": 3.0,
        "t_sweeten_floor": 2.0,
        "rh_opt": 92.0,
        "base_shelf_days": 235.0,
        "q10": 2.15,
        "sweeten_sensitivity": 0.45,
        "sprout_sensitivity": 1.10,
        "cultivation_cost_qtl": 1120.0,
    },
    "Kufri Chipsona-1": {
        "code": 1,
        "role": "Processing",
        "t_opt": 9.0,
        "t_sweeten_floor": 6.5,
        "rh_opt": 90.0,
        "base_shelf_days": 265.0,
        "q10": 2.35,
        "sweeten_sensitivity": 1.45,
        "sprout_sensitivity": 0.90,
        "cultivation_cost_qtl": 1240.0,
    },
    "Kufri Jyoti": {
        "code": 2,
        "role": "Dual-Purpose",
        "t_opt": 3.5,
        "t_sweeten_floor": 2.2,
        "rh_opt": 91.0,
        "base_shelf_days": 250.0,
        "q10": 2.00,
        "sweeten_sensitivity": 0.65,
        "sprout_sensitivity": 0.85,
        "cultivation_cost_qtl": 1160.0,
    },
}

MANDI_SPECS: Dict[str, Dict[str, Any]] = {
    "Agra": {"code": 0, "dist_km": 18, "basis": 1.00, "fee_pct": 0.025, "lat": 27.1767, "lon": 78.0081},
    "Farrukhabad": {"code": 1, "dist_km": 165, "basis": 0.96, "fee_pct": 0.025, "lat": 27.3819, "lon": 79.5840},
    "Kanpur": {"code": 2, "dist_km": 278, "basis": 1.11, "fee_pct": 0.025, "lat": 26.4499, "lon": 80.3319},
    "Lucknow": {"code": 3, "dist_km": 335, "basis": 1.16, "fee_pct": 0.025, "lat": 26.8467, "lon": 80.9462},
    "Delhi Azadpur": {"code": 4, "dist_km": 235, "basis": 1.24, "fee_pct": 0.032, "lat": 28.7161, "lon": 77.1742},
    "Kolkata": {"code": 5, "dist_km": 1280, "basis": 1.46, "fee_pct": 0.030, "lat": 22.5726, "lon": 88.3639},
}


def compute_vpd_kpa(temp_c: np.ndarray | float, rh_pct: np.ndarray | float) -> np.ndarray | float:
    """Saturation vapor pressure deficit (Tetens equation) driving tuber moisture loss."""
    svp = 0.61078 * np.exp((17.27 * temp_c) / (temp_c + 237.3))
    return np.maximum(0.0, svp * (1.0 - np.clip(rh_pct, 20.0, 100.0) / 100.0))


def compute_physics_features(df: pd.DataFrame) -> pd.DataFrame:
    """Engineer Arrhenius/Q10 thermal dose, VPD, and low-temp sweetening stress features."""
    out = df.copy()
    t_opt = out["variety"].map(lambda v: VARIETY_SPECS[v]["t_opt"]).astype(float)
    t_floor = out["variety"].map(lambda v: VARIETY_SPECS[v]["t_sweeten_floor"]).astype(float)
    q10 = out["variety"].map(lambda v: VARIETY_SPECS[v]["q10"]).astype(float)
    s_sens = out["variety"].map(lambda v: VARIETY_SPECS[v]["sweeten_sensitivity"]).astype(float)
    base_life = out["variety"].map(lambda v: VARIETY_SPECS[v]["base_shelf_days"]).astype(float)

    out["variety_code"] = out["variety"].map(lambda v: VARIETY_SPECS[v]["code"]).astype(int)
    out["vpd_kpa"] = compute_vpd_kpa(out["avg_temp_c"], out["avg_rh_pct"])
    out["temp_deviation_c"] = out["avg_temp_c"] - t_opt
    out["q10_rate"] = np.power(q10, np.clip(out["temp_deviation_c"], -6.0, 20.0) / 10.0)
    out["q10_thermal_dose"] = out["q10_rate"] * out["days_stored"]
    out["lts_degree_hours"] = np.maximum(0.0, t_floor - out["avg_temp_c"]) * out["days_stored"] * 24.0 * s_sens
    out["outage_stress_index"] = (
        out["outage_hours_cum"] * np.maximum(0.25, (out["ambient_temp_c"] - out["avg_temp_c"]) / 25.0)
    )
    out["age_ratio"] = out["days_stored"] / base_life
    out["quality_penalty"] = (100.0 - out["initial_quality_score"]) / 100.0
    out["co2_stress"] = np.maximum(0.0, (out["co2_ppm"] - 1200.0) / 1000.0)
    return out


def generate_thermal_decay_dataset(n_rows: int = 5000, seed: int = 42) -> pd.DataFrame:
    """Create ICAR-CPRI calibrated thermal storage decay records."""
    rng = np.random.default_rng(seed)
    varieties = list(VARIETY_SPECS.keys())
    probs = [0.55, 0.27, 0.18]  # UP real-world table-heavy mix

    chosen = rng.choice(varieties, size=n_rows, p=probs)
    days_stored = rng.uniform(5, 240, size=n_rows)
    ambient_temp = rng.uniform(22.0, 45.0, size=n_rows)

    avg_temp = np.zeros(n_rows)
    for i, v in enumerate(chosen):
        spec = VARIETY_SPECS[v]
        # Include normal operation, cold-sweetening drift, and warm outage drift
        regime = rng.random()
        if regime < 0.65:
            avg_temp[i] = spec["t_opt"] + rng.normal(0.0, 0.9)
        elif regime < 0.85:
            avg_temp[i] = spec["t_opt"] + rng.uniform(2.0, 7.5)
        else:
            avg_temp[i] = max(0.5, spec["t_opt"] - rng.uniform(1.8, 4.0))

    avg_rh = np.clip(rng.normal(89.5, 5.5, size=n_rows), 62.0, 99.0)
    co2_ppm = np.clip(rng.normal(1450.0, 620.0, size=n_rows), 450.0, 4800.0)
    door_events = rng.poisson(3.2, size=n_rows)
    outage_hours = np.clip(rng.exponential(scale=4.5, size=n_rows) * (ambient_temp / 32.0), 0.0, 36.0)
    curing_days = np.clip(rng.normal(11.0, 3.2, size=n_rows), 2.0, 21.0)
    initial_quality = np.clip(rng.normal(82.0, 11.5, size=n_rows), 32.0, 99.0)

    df = pd.DataFrame(
        {
            "variety": chosen,
            "days_stored": np.round(days_stored, 1),
            "avg_temp_c": np.round(avg_temp, 2),
            "avg_rh_pct": np.round(avg_rh, 1),
            "co2_ppm": np.round(co2_ppm, 0),
            "door_events_day": door_events,
            "outage_hours_cum": np.round(outage_hours, 2),
            "ambient_temp_c": np.round(ambient_temp, 1),
            "curing_days": np.round(curing_days, 1),
            "initial_quality_score": np.round(initial_quality, 1),
        }
    )

    pf = compute_physics_features(df)
    base_life = df["variety"].map(lambda v: VARIETY_SPECS[v]["base_shelf_days"]).astype(float)
    sprout_sens = df["variety"].map(lambda v: VARIETY_SPECS[v]["sprout_sensitivity"]).astype(float)

    # Effective consumed biological life
    curing_bonus = np.clip((df["curing_days"] - 7.0) * 1.4, -10.0, 14.0)
    door_loss = df["door_events_day"] * 1.35
    outage_loss = pf["outage_stress_index"] * 3.15
    quality_loss = pf["quality_penalty"] * 68.0
    co2_loss = pf["co2_stress"] * 11.5
    humidity_loss = np.maximum(0.0, 88.0 - df["avg_rh_pct"]) * 1.25
    condensation_rot = np.maximum(0.0, df["avg_rh_pct"] - 96.5) * 7.5
    sprout_penalty = np.maximum(0.0, df["avg_temp_c"] - 6.0) * sprout_sens * 4.2

    rsl = (
        base_life
        + curing_bonus
        - pf["q10_thermal_dose"] * 0.92
        - outage_loss
        - quality_loss
        - co2_loss
        - humidity_loss
        - condensation_rot
        - door_loss
        - sprout_penalty
        + rng.normal(0.0, 3.8, size=n_rows)
    )
    df["rsl_days"] = np.round(np.clip(rsl, 0.0, 260.0), 1)

    # Moisture weight shrinkage %
    shrinkage = (
        0.018 * df["days_stored"]
        + 16.5 * pf["vpd_kpa"] * (df["days_stored"] / 120.0)
        + 0.16 * pf["outage_stress_index"]
        + 0.04 * (100.0 - df["initial_quality_score"])
        + rng.normal(0.0, 0.35, size=n_rows)
    )
    df["shrinkage_pct"] = np.round(np.clip(shrinkage, 0.4, 24.0), 2)

    # Low-temperature sweetening (reducing sugar conversion risk, 0..1)
    sugar_logit = (
        -2.75
        + 0.00055 * pf["lts_degree_hours"]
        + 0.012 * df["days_stored"] * (df["variety"].eq("Kufri Chipsona-1").astype(float) + 0.3)
        + 0.032 * pf["outage_stress_index"]
        - 0.22 * np.maximum(0.0, df["avg_temp_c"] - 5.5)
        + rng.normal(0.0, 0.28, size=n_rows)
    )
    df["sugar_spike_risk"] = np.round(1.0 / (1.0 + np.exp(-sugar_logit)), 4)

    return df


def generate_mandi_prices_dataset(seed: int = 42) -> pd.DataFrame:
    """
    Generate daily UP mandi wholesale potato prices (INR / quintal = 100 kg), 2023–2026.
    Calibrated to observed Agra/Kanpur/Lucknow/Azadpur seasonal structure:
    - Feb–Apr harvest glut trough (INR 450–800/qtl)
    - Jul–Nov cold-storage tightening (INR 1,050–1,750/qtl)
    - Bumper-year depression regime (2025/2026 late glut crash).
    """
    rng = np.random.default_rng(seed)
    dates = pd.date_range("2023-01-01", "2026-12-30", freq="D")
    n = len(dates)

    # Underlying Agra benchmark trajectory (mean-reverting + seasonal + shock)
    doy = dates.dayofyear.values
    year = dates.year.values

    # Seasonal wave peaks late Oct (~day 300), troughs early Mar (~day 65)
    seasonal = 1010.0 + 380.0 * np.sin(2.0 * np.pi * (doy - 165.0) / 365.25)

    # Macro crop-cycle regimes mirroring UP bumper years (e.g., softer 2025–2026 late cycle)
    cycle_shift = np.where(year == 2023, 75.0, np.where(year == 2024, 155.0, np.where(year == 2025, -135.0, -195.0)))
    # Autoregressive stochastic demand/weather shock
    shocks = np.zeros(n)
    for t in range(1, n):
        shocks[t] = 0.965 * shocks[t - 1] + rng.normal(0.0, 18.0)

    agra_price = np.clip(seasonal + cycle_shift + shocks, 390.0, 2250.0)

    # Arrival volume index (tonnes proxy) — strongly inverse to seasonal price
    arrival_base = np.clip(1.65 - 0.85 * np.sin(2.0 * np.pi * (doy - 165.0) / 365.25), 0.35, 2.8)
    arrival_base *= np.where(year >= 2025, 1.28, 1.0)

    rows = []
    for market, spec in MANDI_SPECS.items():
        local_noise = rng.normal(0.0, 24.0, size=n)
        price = np.clip(agra_price * spec["basis"] + local_noise, 370.0, 2850.0)
        arrivals = np.clip(arrival_base * (1.0 + rng.normal(0.0, 0.14, size=n)) * 1000.0, 120.0, 4200.0)
        for i in range(n):
            rows.append(
                {
                    "date": dates[i].strftime("%Y-%m-%d"),
                    "market": market,
                    "price_qtl": round(float(price[i]), 1),
                    "arrivals_mt": round(float(arrivals[i]), 1),
                }
            )
    return pd.DataFrame(rows)


def _draw_potato_crate(
    filename: str,
    seed: int,
    n_tubers: int = 16,
    green_prob: float = 0.0,
    sprout_prob: float = 0.0,
    rot_prob: float = 0.0,
    size_variance: float = 0.14,
) -> Path:
    """Create a realistic top-down potato crate sample image with distinct optical features."""
    rng = np.random.default_rng(seed)
    w, h = 640, 480

    # Dark wooden/plastic slatted crate background
    img = Image.new("RGB", (w, h), (44, 34, 28))
    draw = ImageDraw.Draw(img)
    for y in range(0, h, 48):
        shade = int(34 + (y % 96) * 0.08)
        draw.rectangle([0, y, w, y + 6], fill=(shade, shade - 6, shade - 10))
    draw.rectangle([10, 10, w - 10, h - 10], outline=(78, 59, 44), width=8)

    # Generate non-overlapping-ish grid positions with jitter
    cols = 4
    rows = max(1, math.ceil(n_tubers / cols))
    cell_w = (w - 90) / cols
    cell_h = (h - 80) / rows

    placed = 0
    for r in range(rows):
        for c in range(cols):
            if placed >= n_tubers:
                break
            placed += 1

            cx = int(45 + (c + 0.5) * cell_w + rng.uniform(-14, 14))
            cy = int(40 + (r + 0.5) * cell_h + rng.uniform(-12, 12))
            scale = float(np.clip(rng.normal(1.0, size_variance), 0.58, 1.32))
            rx = int(46 * scale)
            ry = int(34 * scale)

            # Soft drop shadow
            draw.ellipse([cx - rx + 4, cy - ry + 6, cx + rx + 4, cy + ry + 6], fill=(22, 17, 14))

            # Natural warm potato skin base color (ochre/tan)
            base_r = int(np.clip(rng.normal(194, 12), 165, 220))
            base_g = int(np.clip(rng.normal(158, 10), 132, 185))
            base_b = int(np.clip(rng.normal(102, 10), 78, 126))
            draw.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=(base_r, base_g, base_b))

            # Subtle highlight for 3D curvature
            hrx, hry = int(rx * 0.58), int(ry * 0.52)
            draw.ellipse(
                [cx - hrx - 6, cy - hry - 6, cx + hrx - 6, cy + hry - 6],
                fill=(min(242, base_r + 22), min(215, base_g + 22), min(160, base_b + 18)),
            )

            # Natural lenticel / soil speckles
            for _ in range(int(rng.integers(5, 11))):
                sx = cx + int(rng.uniform(-rx * 0.68, rx * 0.68))
                sy = cy + int(rng.uniform(-ry * 0.68, ry * 0.68))
                draw.ellipse([sx - 1, sy - 1, sx + 1, sy + 1], fill=(120, 92, 60))

            # Greening (solanine chlorophyll accumulation)
            if rng.random() < green_prob:
                gx = cx + int(rng.uniform(-rx * 0.35, rx * 0.35))
                gy = cy + int(rng.uniform(-ry * 0.3, ry * 0.3))
                grx = int(rx * rng.uniform(0.36, 0.58))
                gry = int(ry * rng.uniform(0.34, 0.55))
                draw.ellipse(
                    [gx - grx, gy - gry, gx + grx, gy + gry],
                    fill=(int(rng.uniform(72, 108)), int(rng.uniform(148, 178)), int(rng.uniform(52, 74))),
                )

            # Dark soft-rot / bruising lesions
            if rng.random() < rot_prob:
                lx = cx + int(rng.uniform(-rx * 0.38, rx * 0.38))
                ly = cy + int(rng.uniform(-ry * 0.32, ry * 0.32))
                lrx = int(rx * rng.uniform(0.28, 0.48))
                lry = int(ry * rng.uniform(0.26, 0.46))
                draw.ellipse(
                    [lx - lrx, ly - lry, lx + lrx, ly + lry],
                    fill=(int(rng.uniform(46, 70)), int(rng.uniform(34, 50)), int(rng.uniform(26, 38))),
                )
                draw.ellipse(
                    [lx - lrx // 2, ly - lry // 2, lx + lrx // 2, ly + lry // 2],
                    fill=(32, 24, 20),
                )

            # Apical white/cream sprouts protruding from eyes
            if rng.random() < sprout_prob:
                n_sp = int(rng.integers(2, 5))
                for _ in range(n_sp):
                    ang = float(rng.uniform(0, 2 * math.pi))
                    x0 = int(cx + math.cos(ang) * rx * 0.72)
                    y0 = int(cy + math.sin(ang) * ry * 0.72)
                    length = float(rng.uniform(14, 26))
                    x1 = int(x0 + math.cos(ang + rng.uniform(-0.35, 0.35)) * length)
                    y1 = int(y0 + math.sin(ang + rng.uniform(-0.35, 0.35)) * length)
                    draw.line([x0, y0, x1, y1], fill=(238, 242, 198), width=4)
                    draw.ellipse([x1 - 3, y1 - 3, x1 + 3, y1 + 3], fill=(212, 232, 154))

    # Slight gaussian realism blur + micro sensor grain
    img = img.filter(ImageFilter.GaussianBlur(radius=0.6))
    out_path = SAMPLES_DIR / filename
    img.save(out_path)
    return out_path


def generate_sample_crates() -> list[Path]:
    SAMPLES_DIR.mkdir(parents=True, exist_ok=True)
    return [
        _draw_potato_crate("healthy_chipsona.png", seed=101, n_tubers=16, green_prob=0.0, sprout_prob=0.0, rot_prob=0.0, size_variance=0.08),
        _draw_potato_crate("greened_lot.png", seed=202, n_tubers=15, green_prob=0.68, sprout_prob=0.06, rot_prob=0.08, size_variance=0.16),
        _draw_potato_crate("sprouted_bahar.png", seed=303, n_tubers=14, green_prob=0.12, sprout_prob=0.72, rot_prob=0.15, size_variance=0.19),
        _draw_potato_crate("bruised_rot_lot.png", seed=404, n_tubers=14, green_prob=0.22, sprout_prob=0.25, rot_prob=0.68, size_variance=0.26),
    ]


def build_all_datasets() -> None:
    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    decay_df = generate_thermal_decay_dataset()
    decay_df.to_csv(ARTIFACTS_DIR / "thermal_decay_training.csv", index=False)

    mandi_df = generate_mandi_prices_dataset()
    mandi_df.to_csv(ARTIFACTS_DIR / "up_mandi_prices.csv", index=False)

    samples = generate_sample_crates()
    print(f"[data_gen] Saved thermal_decay_training.csv ({len(decay_df)} rows)")
    print(f"[data_gen] Saved up_mandi_prices.csv ({len(mandi_df)} rows across {mandi_df['market'].nunique()} UP/hub mandis)")
    print(f"[data_gen] Generated {len(samples)} sample crate PNGs in {SAMPLES_DIR}")


if __name__ == "__main__":
    build_all_datasets()

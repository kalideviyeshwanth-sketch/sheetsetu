"""
Engine 3a: Probabilistic UP Mandi Price Forecaster (LightGBM Quantile Regression)
Outputs calibrated P10 / P50 / P90 price bands for 30, 60, and 90-day horizons
rather than fragile single-point predictions.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Dict, Any, List

import joblib
import numpy as np
import pandas as pd
from lightgbm import LGBMRegressor

from ml.data_gen import ARTIFACTS_DIR, MANDI_SPECS

MODEL_PATH = ARTIFACTS_DIR / "forecast_bundle.pkl"
METRICS_PATH = ARTIFACTS_DIR / "metrics.json"
HORIZONS = [30, 60, 90]
QUANTILES = [0.10, 0.50, 0.90]

FEATURE_COLS = [
    "market_code",
    "price_qtl",
    "arrivals_mt",
    "lag_7",
    "lag_14",
    "lag_30",
    "roll_mean_14",
    "roll_std_14",
    "arrival_roll_14",
    "sin_doy",
    "cos_doy",
]


def _pinball_loss(y_true: np.ndarray, y_pred: np.ndarray, alpha: float) -> float:
    diff = y_true - y_pred
    return float(np.mean(np.maximum(alpha * diff, (alpha - 1.0) * diff)))


def _build_features(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    df["date_dt"] = pd.to_datetime(df["date"])
    df = df.sort_values(["market", "date_dt"]).reset_index(drop=True)
    df["market_code"] = df["market"].map(lambda m: MANDI_SPECS[m]["code"]).astype(int)

    doy = df["date_dt"].dt.day_of_year
    df["sin_doy"] = np.sin(2.0 * np.pi * doy / 365.25)
    df["cos_doy"] = np.cos(2.0 * np.pi * doy / 365.25)

    g = df.groupby("market")
    df["lag_7"] = g["price_qtl"].shift(7)
    df["lag_14"] = g["price_qtl"].shift(14)
    df["lag_30"] = g["price_qtl"].shift(30)
    df["roll_mean_14"] = g["price_qtl"].transform(lambda s: s.rolling(14, min_periods=1).mean())
    df["roll_std_14"] = g["price_qtl"].transform(lambda s: s.rolling(14, min_periods=2).std()).fillna(0.0)
    df["arrival_roll_14"] = g["arrivals_mt"].transform(lambda s: s.rolling(14, min_periods=1).mean())

    for h in HORIZONS:
        # Target = price delta relative to today (reduces non-stationarity across crop cycles)
        df[f"target_delta_{h}"] = g["price_qtl"].shift(-h) - df["price_qtl"]
    return df


def train_forecast_models() -> Dict[str, Any]:
    prices_df = pd.read_csv(ARTIFACTS_DIR / "up_mandi_prices.csv")
    feat_df = _build_features(prices_df).dropna(subset=["lag_30"]).reset_index(drop=True)

    # Chronological 3-way split: train -> conformal calibration -> strict future holdout (180d)
    max_dt = feat_df["date_dt"].max()
    test_cutoff = max_dt - pd.Timedelta(days=180)
    cal_cutoff = max_dt - pd.Timedelta(days=360)

    models: Dict[str, Dict[str, LGBMRegressor]] = {}
    cqr_offsets: Dict[str, float] = {}
    metrics: Dict[str, Any] = {}

    for h in HORIZONS:
        target_col = f"target_delta_{h}"
        valid = feat_df.dropna(subset=[target_col]).copy()
        train_df = valid[valid["date_dt"] < cal_cutoff]
        cal_df = valid[(valid["date_dt"] >= cal_cutoff) & (valid["date_dt"] < test_cutoff)]
        test_df = valid[valid["date_dt"] >= test_cutoff]

        X_train, y_train = train_df[FEATURE_COLS], train_df[target_col].values
        X_cal, y_cal = cal_df[FEATURE_COLS], cal_df[target_col].values
        X_test, y_test = test_df[FEATURE_COLS], test_df[target_col].values

        h_models: Dict[str, LGBMRegressor] = {}
        preds_q: Dict[str, np.ndarray] = {}
        cal_q: Dict[str, np.ndarray] = {}
        pinball: Dict[str, float] = {}

        for q in QUANTILES:
            q_key = f"p{int(q * 100)}"
            model = LGBMRegressor(
                objective="quantile",
                alpha=q,
                n_estimators=160,
                learning_rate=0.045,
                num_leaves=15,
                min_child_samples=40,
                subsample=0.85,
                colsample_bytree=0.85,
                reg_lambda=2.0,
                random_state=42,
                verbose=-1,
                n_jobs=2,
            )
            model.fit(X_train, y_train)
            h_models[q_key] = model
            cal_q[q_key] = model.predict(X_cal)
            preds_q[q_key] = model.predict(X_test)

        # Conformalized Quantile Regression (CQR) finite-sample coverage correction
        cal_lo = np.minimum(cal_q["p10"], cal_q["p50"])
        cal_hi = np.maximum(cal_q["p90"], cal_q["p50"])
        nonconf = np.maximum(cal_lo - y_cal, y_cal - cal_hi)
        q_hat = float(max(0.0, np.quantile(nonconf, 0.80)))
        cqr_offsets[str(h)] = round(q_hat, 2)

        p10 = np.minimum(preds_q["p10"], preds_q["p50"]) - q_hat
        p90 = np.maximum(preds_q["p90"], preds_q["p50"]) + q_hat
        for q, q_key, arr in [(0.10, "p10", p10), (0.50, "p50", preds_q["p50"]), (0.90, "p90", p90)]:
            pinball[q_key] = round(_pinball_loss(y_test, arr, q), 2)

        coverage = float(np.mean((y_test >= p10) & (y_test <= p90)))
        mae_p50 = float(np.mean(np.abs(y_test - preds_q["p50"])))

        models[str(h)] = h_models
        metrics[f"h{h}_days"] = {
            "mae_p50_inr_qtl": round(mae_p50, 2),
            "pinball_loss": pinball,
            "cqr_offset_inr_qtl": round(q_hat, 2),
            "interval_coverage_80pct": round(coverage, 3),
        }

    bundle = {
        "feature_cols": FEATURE_COLS,
        "horizons": HORIZONS,
        "models": models,
        "cqr_offsets": cqr_offsets,
        "metrics": metrics,
        "provenance": "Agmarknet-profile seasonal UP mandi series (2023–2026); drop-in compatible with live data.gov.in API",
    }
    joblib.dump(bundle, MODEL_PATH)

    all_metrics: Dict[str, Any] = {}
    if METRICS_PATH.exists():
        all_metrics = json.loads(METRICS_PATH.read_text(encoding="utf-8"))
    all_metrics["engine3a_forecast"] = {
        "model": "Conformalized LightGBM Quantile Regression (CQR P10 / P50 / P90)",
        "markets": list(MANDI_SPECS.keys()),
        "horizons_days": HORIZONS,
        "metrics": metrics,
        "provenance": bundle["provenance"],
    }
    METRICS_PATH.write_text(json.dumps(all_metrics, indent=2), encoding="utf-8")
    print(f"[train_forecast] Saved {MODEL_PATH} | Metrics: {metrics}")
    return all_metrics["engine3a_forecast"]


class MandiForecastEngine:
    def __init__(
        self,
        bundle_path: Path = MODEL_PATH,
        prices_path: Path = ARTIFACTS_DIR / "up_mandi_prices.csv",
    ) -> None:
        self.bundle = joblib.load(bundle_path)
        self.feature_cols = self.bundle["feature_cols"]
        self.models = self.bundle["models"]
        self.cqr_offsets = self.bundle.get("cqr_offsets", {})
        raw = pd.read_csv(prices_path)
        self.feat_df = _build_features(raw)

    def get_market_history(self, market: str, days: int = 90) -> List[Dict[str, Any]]:
        sub = self.feat_df[self.feat_df["market"] == market].tail(days)
        return [
            {
                "date": row["date"],
                "price_qtl": round(float(row["price_qtl"]), 1),
                "arrivals_mt": round(float(row["arrivals_mt"]), 1),
            }
            for _, row in sub.iterrows()
        ]

    def get_latest_spot(self, market: str, crash_pct: float = 0.0) -> float:
        sub = self.feat_df[self.feat_df["market"] == market].iloc[-1]
        return round(float(sub["price_qtl"]) * (1.0 - crash_pct / 100.0), 1)

    def forecast_market(self, market: str, crash_pct: float = 0.0) -> Dict[str, Any]:
        latest = self.feat_df[self.feat_df["market"] == market].dropna(subset=["lag_30"]).iloc[-1:]
        X = latest[self.feature_cols].copy()
        spot = float(latest["price_qtl"].iloc[0])
        shock_mult = max(0.35, 1.0 - crash_pct / 100.0)

        points: List[Dict[str, Any]] = [
            {
                "horizon_days": 0,
                "label": "Today",
                "p10": round(spot * shock_mult, 1),
                "p50": round(spot * shock_mult, 1),
                "p90": round(spot * shock_mult, 1),
            }
        ]
        for h in HORIZONS:
            h_models = self.models[str(h)]
            q_hat = float(self.cqr_offsets.get(str(h), 0.0))
            p10_raw = spot + float(h_models["p10"].predict(X)[0]) - q_hat
            p50_raw = spot + float(h_models["p50"].predict(X)[0])
            p90_raw = spot + float(h_models["p90"].predict(X)[0]) + q_hat

            # Ensure non-crossing quantiles & clamp realistic mandi floor/ceiling
            p10 = max(350.0, min(p10_raw, p50_raw)) * shock_mult
            p50 = max(380.0, p50_raw) * shock_mult
            p90 = max(p50_raw, p90_raw) * shock_mult
            points.append(
                {
                    "horizon_days": h,
                    "label": f"+{h}d",
                    "p10": round(p10, 1),
                    "p50": round(p50, 1),
                    "p90": round(p90, 1),
                }
            )

        return {
            "market": market,
            "as_of": str(latest["date"].iloc[0]),
            "spot_qtl": round(spot * shock_mult, 1),
            "crash_pct_applied": crash_pct,
            "forecast": points,
        }


if __name__ == "__main__":
    train_forecast_models()

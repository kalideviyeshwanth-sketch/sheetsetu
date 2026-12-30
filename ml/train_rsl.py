"""
Engine 1: Physics-Informed Biological Shelf-Life (RSL), Shrinkage & Sugar-Spike Predictor
Combines Arrhenius/Q10 thermal-dose & VPD physics features with XGBoost regressors.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Dict, Any

import joblib
import numpy as np
import pandas as pd
from sklearn.metrics import mean_absolute_error, root_mean_squared_error, r2_score
from sklearn.model_selection import train_test_split
from xgboost import XGBRegressor

from ml.data_gen import ARTIFACTS_DIR, compute_physics_features

FEATURE_COLS = [
    "variety_code",
    "days_stored",
    "avg_temp_c",
    "avg_rh_pct",
    "co2_ppm",
    "door_events_day",
    "outage_hours_cum",
    "ambient_temp_c",
    "curing_days",
    "initial_quality_score",
    "vpd_kpa",
    "temp_deviation_c",
    "q10_rate",
    "q10_thermal_dose",
    "lts_degree_hours",
    "outage_stress_index",
    "age_ratio",
    "quality_penalty",
    "co2_stress",
]

MODEL_PATH = ARTIFACTS_DIR / "rsl_bundle.pkl"
METRICS_PATH = ARTIFACTS_DIR / "metrics.json"


def train_rsl_models() -> Dict[str, Any]:
    csv_path = ARTIFACTS_DIR / "thermal_decay_training.csv"
    df = pd.read_csv(csv_path)
    pf = compute_physics_features(df)

    X = pf[FEATURE_COLS]
    targets = {
        "rsl_days": {"n_estimators": 220, "max_depth": 5, "lr": 0.06},
        "shrinkage_pct": {"n_estimators": 180, "max_depth": 4, "lr": 0.06},
        "sugar_spike_risk": {"n_estimators": 180, "max_depth": 4, "lr": 0.06},
    }

    idx_train, idx_test = train_test_split(np.arange(len(pf)), test_size=0.2, random_state=42)
    X_train, X_test = X.iloc[idx_train], X.iloc[idx_test]

    models: Dict[str, XGBRegressor] = {}
    metrics: Dict[str, Dict[str, float]] = {}

    for target, cfg in targets.items():
        y_train = pf[target].iloc[idx_train]
        y_test = pf[target].iloc[idx_test]

        model = XGBRegressor(
            n_estimators=cfg["n_estimators"],
            max_depth=cfg["max_depth"],
            learning_rate=cfg["lr"],
            subsample=0.85,
            colsample_bytree=0.85,
            random_state=42,
            n_jobs=2,
            verbosity=0,
        )
        model.fit(X_train, y_train)
        preds = model.predict(X_test)
        if target == "sugar_spike_risk":
            preds = np.clip(preds, 0.0, 1.0)
        elif target == "rsl_days":
            preds = np.clip(preds, 0.0, 260.0)
        else:
            preds = np.clip(preds, 0.0, 30.0)

        models[target] = model
        metrics[target] = {
            "mae": round(float(mean_absolute_error(y_test, preds)), 4),
            "rmse": round(float(root_mean_squared_error(y_test, preds)), 4),
            "r2": round(float(r2_score(y_test, preds)), 4),
        }

    bundle = {
        "feature_cols": FEATURE_COLS,
        "models": models,
        "metrics": metrics,
        "provenance": "ICAR-CPRI calibrated Q10/Arrhenius synthetic chamber telemetry (pilot recalibration ready)",
    }
    joblib.dump(bundle, MODEL_PATH)

    # Merge into shared metrics.json
    all_metrics: Dict[str, Any] = {}
    if METRICS_PATH.exists():
        all_metrics = json.loads(METRICS_PATH.read_text(encoding="utf-8"))
    all_metrics["engine1_rsl"] = {
        "model": "Physics-Informed XGBoost Ensemble (Q10 + VPD + LTS features)",
        "train_rows": int(len(X_train)),
        "test_rows": int(len(X_test)),
        "metrics": metrics,
        "provenance": bundle["provenance"],
    }
    METRICS_PATH.write_text(json.dumps(all_metrics, indent=2), encoding="utf-8")
    print(f"[train_rsl] Saved {MODEL_PATH} | Metrics: {metrics}")
    return all_metrics["engine1_rsl"]


class RSLEngine:
    def __init__(self, bundle_path: Path = MODEL_PATH) -> None:
        self.bundle = joblib.load(bundle_path)
        self.feature_cols = self.bundle["feature_cols"]
        self.models = self.bundle["models"]

    def predict_batch(self, rows: list[Dict[str, Any]]) -> list[Dict[str, float]]:
        df = pd.DataFrame(rows)
        pf = compute_physics_features(df)
        X = pf[self.feature_cols]

        rsl = np.clip(self.models["rsl_days"].predict(X), 0.0, 260.0)
        shrink = np.clip(self.models["shrinkage_pct"].predict(X), 0.3, 28.0)
        sugar = np.clip(self.models["sugar_spike_risk"].predict(X), 0.0, 1.0)

        results = []
        for i in range(len(rows)):
            # Estimate thermal outage survival hours before crossing critical decay
            temp_gap = max(1.0, float(df["ambient_temp_c"].iloc[i]) - float(df["avg_temp_c"].iloc[i]))
            outage_survival = float(np.clip((rsl[i] * 0.16) / (temp_gap / 32.0), 1.5, 42.0))
            results.append(
                {
                    "rsl_days": round(float(rsl[i]), 1),
                    "shrinkage_pct": round(float(shrink[i]), 2),
                    "sugar_spike_risk": round(float(sugar[i]), 3),
                    "outage_survival_hours": round(outage_survival, 1),
                    "q10_thermal_dose": round(float(pf["q10_thermal_dose"].iloc[i]), 1),
                    "vpd_kpa": round(float(pf["vpd_kpa"].iloc[i]), 3),
                }
            )
        return results


if __name__ == "__main__":
    train_rsl_models()

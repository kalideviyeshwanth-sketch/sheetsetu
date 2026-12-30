# SheetSetu — Biological Shelf-Life, Abandonment-Risk & FEFO Liquidation Engine

**Hack Uttar Pradesh 2026 · Arena 03: AgriTech + Climate Resilience**

SheetSetu turns static Uttar Pradesh potato cold storages (*sheetgrahs*) from blind wall-thermometer **FIFO** warehouses into biological, economic, **FEFO** (*First-Expired, First-Out*) decision hubs—tackling the Agra–Farrukhabad–Kanpur storage abandonment crisis.

## The Three-Engine AI Stack

1. **Engine 1 — Physics-Informed Biological Shelf-Life (RSL) Predictor (`ml/train_rsl.py`)**
   - Combines **Arrhenius/$Q_{10}$ cumulative thermal dose**, **Tetens Vapor Pressure Deficit (VPD)**, and **low-temperature sweetening (LTS) degree-hours** with **XGBoost Regressors**.
   - Outputs `rsl_days`, `shrinkage_pct`, `sugar_spike_risk`, and `outage_survival_hours` per farmer lot.
   - *Data honesty:* Trained on ICAR-CPRI–calibrated synthetic chamber telemetry (drop-in recalibration ready for pilot ESP32/MQTT logs).
2. **Engine 2 — Crate Vision Defect & Grade Inspector (`ml/cv_grader.py`)**
   - Real **OpenCV HSV/LAB contour & morphological pipeline** (with clean YOLOv8 hook) inspecting sample crate photos for **greening (solanine %)**, **soft-rot/bruising %**, **apical sprouting**, and **tuber size uniformity**.
   - Attaching a scan to any lot recalculates **Engine 1 RSL** and **Engine 3 dispatch** live.
3. **Engine 3 — Probabilistic Mandi Forecast + Prescriptive LP Optimizer (`ml/train_forecast.py`, `ml/optimizer.py`)**
   - **LightGBM Quantile Regression (`P10 / P50 / P90`)** across 6 UP/hub markets (*Agra, Farrukhabad, Kanpur, Lucknow, Delhi Azadpur, Kolkata*) using chronological validation (zero data leakage).
   - **SciPy HiGHS Linear Program** allocating quintals across *Sell Now*, *Hold 30/60/90d*, and *B2B Dehydration / Starch Diversion* net of UP freight, mandi fees, accruing sheetgrah rent, and ML shrinkage.
   - Outputs the **Abandonment Risk Index (ARI 0–100)** and deterministic **Hindi WhatsApp + TTS Farmer Advisory Cards** (`backend/advisory.py`).

## Quick Start (Windows PowerShell)

```powershell
# 1. Create & populate virtual env (one time)
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt

# 2. Generate datasets, sample crate PNGs & train XGBoost + LightGBM models
.\.venv\Scripts\python.exe -m ml.data_gen
.\.venv\Scripts\python.exe -m ml.train_rsl
.\.venv\Scripts\python.exe -m ml.train_forecast

# 3. Install frontend dependencies (one time)
cd frontend; npm install; cd ..

# 4. Run Backend + Frontend
.\start.ps1
```

- **UI:** `http://localhost:5173`
- **API Docs (Swagger):** `http://127.0.0.1:8000/docs`
- **Live Telemetry WebSocket:** `ws://127.0.0.1:8000/ws/telemetry`
- **Model Metrics & Provenance:** `http://127.0.0.1:8000/api/metrics`

## Open-Source Acknowledgments (per Unstop Rules)

FastAPI, Uvicorn, Pydantic, WebSockets, NumPy, Pandas, SciPy (HiGHS), scikit-learn, XGBoost, LightGBM, OpenCV, Pillow, joblib, React, Vite, TypeScript, Tailwind CSS, Recharts, Lucide Icons.

## Data Provenance

- **Thermal Decay Dataset:** Physics-calibrated synthetic dataset grounded in published potato respiration, curing, shrinkage, and low-temperature sweetening behavior across *Kufri Bahar*, *Kufri Chipsona-1*, and *Kufri Jyoti*.
- **Mandi Price Dataset:** Agmarknet-profile seasonal UP potato wholesale series (2023–2026) structured as a direct drop-in for live `data.gov.in` Agmarknet exports.
- **Sample Crate Images:** Generated calibrated PNG test crates demonstrating distinct greening, sprouting, and soft-rot optical profiles (live user photo upload supported).

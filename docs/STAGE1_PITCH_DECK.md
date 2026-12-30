# SheetSetu — Stage 1 Pitch Deck Blueprint (8 Slides)

Mapped directly to **Hack Uttar Pradesh 2026** Unstop Judging Criteria:
- **Technical Complexity & Architecture (30%)**
- **Innovation & Originality (25%)**
- **Real-World Impact & Feasibility (25%)**
- **Design & User Experience (20%)**

---

### Slide 1 — Title & Hook
**Title:** **SheetSetu** — *Biological Shelf-Life, Abandonment-Risk & FEFO Liquidation Engine*  
**Subtitle:** Turning Uttar Pradesh’s Potato Cold Storages (*Sheetgrahs*) from Blind Thermometers into Profit-Saving AI Decision Hubs  
**Track:** Arena 03 · AgriTech + Climate Resilience | Hack Uttar Pradesh 2026  
**Visual:** Screenshot of the **6-Chamber Digital Twin** hero view.  
**Speaker Note (15s):** “Every November in Agra, farmers walk away from millions of potato sacks locked inside cold storages. SheetSetu stops abandonment 90 days before it happens.”

---

### Slide 2 — The UP Crisis (Real Problem, Real Math)
- UP produces **~33–38% of India’s potatoes (24+ MMT)** and holds **~15 MMT** cold storage capacity (highest in India).
- **Agra alone:** 75,000+ hectares, **450+ cold storages**.
- **The Storage-to-Mandi Trap:** Cultivation **₹11–12/kg** + storage rent **~₹130 / 50-kg packet**. When prices crash to **₹4–5/kg**, farmers lose **₹17,000–19,000/ha**.
- **The Result:** Unclaimed stock left past November expiry → operators dump rotting sacks to make room for fresh harvest.
- **Root Cause:** Three blindnesses — *Chamber Biology Blindness*, *Visual Defect Blindness*, and *Economic Break-Even Blindness*.

---

### Slide 3 — The Shift: From Blind FIFO to AI-Driven FEFO
Side-by-side comparison table:
| Dimension | Existing Sheetgrah / Apps | **SheetSetu** |
| :--- | :--- | :--- |
| Storage Metric | Static wall °C | **Biological RSL (days), Shrinkage %, Sugar-Spike Risk** |
| Quality Inspection | Manual peek / costly rack cameras | **1 Smartphone Crate Photo → OpenCV Grading** |
| Market Signal | Spot price / single-point LSTM | **P10/P50/P90 Quantile Bands + LP Optimal Dispatch** |
| Loss Prevention | Realize rot in November | **90-Day Abandonment Risk Index (ARI) + B2B Diversion** |
| Farmer UX | English dashboard | **Zero-App Hindi WhatsApp + Voice Advisory** |

---

### Slide 4 — Deep Technical Architecture (30% Rubric Core)
Embed the clean system diagram from `docs/ARCHITECTURE.md`:
- **Edge:** Chamber Telemetry (ESP32/MQTT or operator logs) + Smartphone Crate Photos.
- **Backend:** Python FastAPI + WebSocket (`/ws/telemetry`) + SQLite/Postgres + TimescaleDB upgrade path.
- **3 AI/OR Engines:**
  1. **XGBoost Physics-Informed RSL** ($Q_{10}$ thermal dose, Tetens VPD, LTS degree-hours)
  2. **OpenCV HSV/LAB Defect & Size CV** (greening/solanine, soft rot, sprouts, uniformity)
  3. **LightGBM Quantile (P10/P50/P90) + SciPy HiGHS LP Optimizer** (net of freight, mandi fee, rent & shrinkage)
- **Adaptive AI Angle (Adaption Labs fit):** Physics prior gives day-1 accuracy with zero cold-start; streaming pilot sensor residuals continuously recalibrate XGBoost per chamber.

---

### Slide 5 — Validation Metrics & Data Honesty
Verified holdout results from `ml/artifacts/metrics.json`:
- **Engine 1 — Physics-Informed XGBoost Ensemble (20% holdout, 1,000 rows):**
  - Remaining Viable Shelf-Life (`rsl_days`): **MAE = 4.39 days**, RMSE = 6.05 days, **$R^2$ = 0.9916**
  - Moisture Shrinkage (`shrinkage_pct`): **MAE = 0.34%**, RMSE = 0.43%, **$R^2$ = 0.9741**
  - Sugar-Spike Risk (`sugar_spike_risk`): **MAE = 0.028**, RMSE = 0.040, **$R^2$ = 0.9230**
- **Engine 2 — OpenCV HSV/LAB Defect & Grade Pipeline (calibrated sample crates):**
  - `healthy_chipsona.png` → **97.0/100 (`Processing-A`)**, 0% greening, 0% rot, 0 sprouts, 87.3% uniformity
  - `greened_lot.png` → **63.9/100 (`Table-B`)**, 8.94% greening detected, 6 tubers flagged
  - `sprouted_bahar.png` → **39.8/100 (`Divert-Starch`)**, 16 sprouts detected (29.3% risk)
  - `bruised_rot_lot.png` → **36.5/100 (`Divert-Starch`)**, 8.19% soft-rot/bruise lesions, 7 tubers flagged
- **Engine 3a — Conformalized LightGBM Quantile Regression (strict chronological 180-day future holdout):**
  - `+30d`: MAE (P50) = **₹95.56/qtl** · 80% CQR Coverage = **88.7%**
  - `+60d`: MAE (P50) = **₹78.87/qtl** · 80% CQR Coverage = **98.6%**
  - `+90d`: MAE (P50) = **₹96.60/qtl** · 80% CQR Coverage = **82.6%**
- **Transparency Note:** Explicitly disclose ICAR-CPRI–calibrated thermal physics data & Agmarknet-profile seasonal mandi series — drop-in ready for live `data.gov.in` API & Agra pilot telemetry.

---

### Slide 6 — Product Experience & Live Demo Flow (20% UX Core)
4 crisp screenshots from the running app:
1. **6-Chamber Digital Twin** (live WebSocket telemetry + ARI heat colors)
2. **Crate Vision Scanner** (annotated greening/rot/sprout overlay closing loop to Lot #)
3. **Mandi Forecast Fan Chart** (`P10–P90` vs red Break-Even line + SVG Agra freight corridor)
4. **Abandonment Queue + Hindi WhatsApp/TTS Advisory Card**

---

### Slide 7 — Impact, Business Model & Scalability (25% Feasibility Core)
- **Modeled Pilot Impact (clearly labeled):** For one 5,000-MT sheetgrah, cutting abandonment/spoilage losses from ~8% to ~5% at ₹10/kg preserves **~₹1.5 crore/season** across 300–500 linked farmers.
- **Zero-Capex Adoption:** Works with existing storages on smartphone scans + daily logs; hardware IoT is optional.
- **Pricing:** **₹3–5 per 50-kg packet / season** (~3% of ₹130 rent) paid by operators + optional B2B dehydration matching commission.
- **Multi-Tenant Scale:** `<10 KB/min` telemetry per chamber; one cloud node serves all 450+ Agra storages with offline edge buffering.

---

### Slide 8 — Roadmap (Stage 1 → Stage 3 Finale → Pilot)
- **Now (Dec 31 Stage 1):** Working 3-engine MVP, live FastAPI + React Digital Twin, Chaos Simulator, incremental Git trail.
- **Stage 2 Mentorship (Jan 1–8):** Integrate live `data.gov.in` Agmarknet pull, fine-tuned YOLOv8n potato defect weights, and Postgres/TimescaleDB Docker deployment.
- **Stage 3 Grand Finale (Jan 17):** Live hosted cloud deployment + field test with real Agra smartphone crate photos + optional Bhashini/Sarvam regional voice.
- **90-Day Pilot:** Partner with 2–3 Agra sheetgrahs (Khandoli / Fatehabad block) to calibrate chamber residuals.

---

## 3-Minute Live Demo Choreography
1. **0:00–0:35:** Land on Digital Twin (live WebSocket tick). Click a healthy *Chipsona-1* lot vs. an amber/red *Kufri Bahar* lot.
2. **0:35–1:15:** Open **Crate Vision CV**, click *Greened / Rot* sample (or live uploaded photo), inspect defect overlays, click **Apply & Recalc** on a healthy lot — watch its RSL & ARI shift live.
3. **1:15–2:00:** Open **Mandi & LP Optimizer** — point to the red **Break-Even line vs P10–P90 band** and the freight-adjusted Kanpur/Azadpur/B2B route table.
4. **2:00–2:40 (Mic Drop):** Hit **`8h Outage (44°C)`** → watch chambers spike amber/crimson, FEFO queue re-sort, and **`FEFO Gain vs Blind FIFO`** jump live.
5. **2:40–3:00:** Click **Hindi Card → Speak** to play the zero-app farmer advisory. End cleanly.

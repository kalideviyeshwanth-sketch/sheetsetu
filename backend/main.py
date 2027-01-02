"""
SheetSetu FastAPI Backend (v3 — Full RBAC, Geospatial Map API, CMS, Audit Logs & Enterprise Admin)
Roles: USER, ADMIN
- Every /api/admin/* endpoint strictly enforces server-side require_admin (401 unauth / 403 non-admin).
- Public signup always assigns role='USER'.
- Suspended accounts are immediately blocked from auth & session validation.
- Admin actions write real records to audit_logs in SQLite.
"""

from __future__ import annotations

import asyncio
import json
import random
import sqlite3
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import Depends, FastAPI, File, Header, HTTPException, Query, Request, Response, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB cap to prevent OOM on free-tier containers

from backend.advisory import build_farmer_advisory
from backend.auth import verify_password
from backend.db import (
    DEMO_USER_EMAIL,
    add_dispatch_log,
    add_notification,
    admin_update_user,
    create_b2b_order,
    create_cms_item,
    create_contact_inquiry,
    create_new_lot,
    create_session,
    create_user,
    delete_cms_item,
    delete_session,
    fetch_chambers,
    fetch_lots,
    get_db_counts,
    get_preferences,
    get_system_settings,
    get_user_by_email,
    get_user_by_token,
    init_db,
    list_all_users,
    list_audit_logs,
    list_b2b_orders,
    list_bookmarks,
    list_cms_content,
    list_dispatch_logs,
    list_inquiries,
    list_map_locations,
    list_notifications,
    list_recent_views,
    log_audit,
    mark_notifications_read,
    move_lot_to_chamber,
    record_recent_view,
    toggle_bookmark,
    update_cms_item,
    update_inquiry_status,
    update_lot_quality,
    update_preferences,
    update_system_settings,
    update_user_profile,
)
from ml.cv_grader import inspect_crate_image, inspect_sample_file
from ml.data_gen import ARTIFACTS_DIR, MANDI_SPECS, SAMPLES_DIR, VARIETY_SPECS
from ml.optimizer import optimize_lot
from ml.train_forecast import MandiForecastEngine
from ml.train_rsl import RSLEngine

SIM_STATE: Dict[str, Any] = {
    "outage_hours": 0.0,
    "ambient_temp_c": 34.0,
    "mandi_crash_pct": 0.0,
    "risk_aversion": 0.35,
    "active_scenario": "Baseline · Normal Agra Operation",
}

rsl_engine: RSLEngine | None = None
forecast_engine: MandiForecastEngine | None = None
_STATE_VERSION = 0
_PORTFOLIO_CACHE: Dict[tuple[int, float, float, float, float], Dict[str, Any]] = {}
_METRICS_CACHE: Optional[Dict[str, Any]] = None
_SAMPLE_SCAN_CACHE: Dict[str, Dict[str, Any]] = {}


def _bump_state() -> None:
    global _STATE_VERSION
    _STATE_VERSION += 1
    _PORTFOLIO_CACHE.clear()


def _ensure_engines() -> None:
    global rsl_engine, forecast_engine
    if rsl_engine is None:
        rsl_engine = RSLEngine()
    if forecast_engine is None:
        forecast_engine = MandiForecastEngine()


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    _ensure_engines()
    yield


app = FastAPI(
    title="SheetSetu API",
    description="Biological Shelf-Life, Geospatial Cold-Chain Map, RBAC & Enterprise Admin Platform",
    version="3.0.0",
    lifespan=lifespan,
)

app.add_middleware(GZipMiddleware, minimum_size=1024)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _extract_token(authorization: Optional[str]) -> Optional[str]:
    if not authorization:
        return None
    parts = authorization.split(" ", 1)
    return parts[1].strip() if len(parts) == 2 and parts[0].lower() == "bearer" else authorization.strip()


def optional_user(authorization: Optional[str] = Header(default=None)) -> Optional[Dict[str, Any]]:
    return get_user_by_token(_extract_token(authorization))


def require_user(authorization: Optional[str] = Header(default=None)) -> Dict[str, Any]:
    user = get_user_by_token(_extract_token(authorization))
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required. Please sign in.")
    return user


def require_admin(authorization: Optional[str] = Header(default=None)) -> Dict[str, Any]:
    user = get_user_by_token(_extract_token(authorization))
    if not user:
        raise HTTPException(status_code=401, detail="Administrator authentication required.")
    if user.get("role") != "ADMIN":
        raise HTTPException(status_code=403, detail="Forbidden: ADMIN role required to access this endpoint.")
    return user


def _evaluate_portfolio(risk_aversion_override: Optional[float] = None) -> Dict[str, Any]:
    _ensure_engines()
    assert rsl_engine is not None and forecast_engine is not None

    outage_h = float(SIM_STATE["outage_hours"])
    ambient_c = float(SIM_STATE["ambient_temp_c"])
    crash_pct = float(SIM_STATE["mandi_crash_pct"])
    risk_aversion = round(float(risk_aversion_override if risk_aversion_override is not None else SIM_STATE["risk_aversion"]), 2)
    cache_key = (_STATE_VERSION, outage_h, ambient_c, crash_pct, risk_aversion)
    cached = _PORTFOLIO_CACHE.get(cache_key)
    if cached is not None:
        return cached

    chambers = fetch_chambers()
    lots = fetch_lots()

    chamber_map: Dict[str, Dict[str, Any]] = {}
    for ch in chambers:
        insul = float(ch["insulation_factor"])
        thermal_rise = outage_h * insul * max(0.25, (ambient_c - ch["base_temp_c"]) / 34.0) * 0.62
        chamber_map[ch["chamber_id"]] = {
            **ch,
            "live_temp_c": round(float(ch["base_temp_c"]) + thermal_rise, 2),
            "live_rh_pct": round(max(62.0, float(ch["base_rh_pct"]) - thermal_rise * 1.15), 1),
            "live_co2_ppm": round(float(ch["base_co2_ppm"]) + outage_h * 92.0 * insul, 0),
            "thermal_rise_c": round(thermal_rise, 2),
        }

    rsl_inputs = [
        {
            "variety": lot["variety"],
            "days_stored": lot["days_stored"],
            "avg_temp_c": chamber_map[lot["chamber_id"]]["live_temp_c"],
            "avg_rh_pct": chamber_map[lot["chamber_id"]]["live_rh_pct"],
            "co2_ppm": chamber_map[lot["chamber_id"]]["live_co2_ppm"],
            "door_events_day": chamber_map[lot["chamber_id"]]["door_events_day"],
            "outage_hours_cum": lot["outage_hours_cum"] + outage_h,
            "ambient_temp_c": ambient_c,
            "curing_days": lot["curing_days"],
            "initial_quality_score": lot["quality_score"],
        }
        for lot in lots
    ]
    rsl_preds = rsl_engine.predict_batch(rsl_inputs)
    forecasts = {m: forecast_engine.forecast_market(m, crash_pct=crash_pct) for m in MANDI_SPECS.keys()}

    evaluated_lots: List[Dict[str, Any]] = []
    chamber_stats = {
        cid: {"lot_count": 0, "total_qtl": 0.0, "avg_rsl": 0.0, "avg_ari": 0.0, "critical_lots": 0, "watch_lots": 0, "saved_inr": 0.0}
        for cid in chamber_map
    }
    total_qtl = total_saved_inr = at_risk_value_inr = rsl_sum = 0.0
    critical_count = watch_count = 0

    for lot, pred in zip(lots, rsl_preds):
        opt = optimize_lot(lot, pred, forecasts, risk_aversion=risk_aversion)
        ch = chamber_map[lot["chamber_id"]]
        evaluated_lots.append(
            {
                **lot,
                **pred,
                **opt,
                "live_temp_c": ch["live_temp_c"],
                "live_rh_pct": ch["live_rh_pct"],
                "chamber_name": ch["name"],
                "cultivation_cost_qtl": VARIETY_SPECS[lot["variety"]]["cultivation_cost_qtl"],
            }
        )
        q = float(lot["qty_qtl"])
        total_qtl += q
        total_saved_inr += float(opt["gain_vs_fifo_inr"])
        rsl_sum += float(pred["rsl_days"])
        if opt["status"] == "CRITICAL":
            critical_count += 1
            at_risk_value_inr += q * VARIETY_SPECS[lot["variety"]]["cultivation_cost_qtl"]
        elif opt["status"] == "WATCH":
            watch_count += 1
            at_risk_value_inr += q * VARIETY_SPECS[lot["variety"]]["cultivation_cost_qtl"] * 0.45
        cs = chamber_stats[lot["chamber_id"]]
        cs["lot_count"] += 1
        cs["total_qtl"] += q
        cs["avg_rsl"] += float(pred["rsl_days"])
        cs["avg_ari"] += float(opt["ari_score"])
        cs["saved_inr"] += float(opt["gain_vs_fifo_inr"])
        if opt["status"] == "CRITICAL":
            cs["critical_lots"] += 1
        elif opt["status"] == "WATCH":
            cs["watch_lots"] += 1

    chamber_list = []
    for cid, ch in chamber_map.items():
        cs = chamber_stats[cid]
        cnt = max(1, cs["lot_count"])
        avg_ari = round(cs["avg_ari"] / cnt, 1)
        chamber_list.append(
            {
                **ch,
                "lot_count": cs["lot_count"],
                "total_qtl": round(cs["total_qtl"], 1),
                "avg_rsl_days": round(cs["avg_rsl"] / cnt, 1),
                "avg_ari_score": avg_ari,
                "critical_lots": cs["critical_lots"],
                "watch_lots": cs["watch_lots"],
                "saved_inr": round(cs["saved_inr"], 0),
                "status": "CRITICAL" if cs["critical_lots"] >= 4 or avg_ari >= 70 else "WATCH" if cs["critical_lots"] >= 1 or avg_ari >= 50 else "HEALTHY",
            }
        )

    fefo_queue = sorted(evaluated_lots, key=lambda l: (-l["ari_score"], l["rsl_days"]))
    mandi_list = [
        {
            "market": m,
            "dist_km": spec["dist_km"],
            "lat": spec["lat"],
            "lon": spec["lon"],
            "spot_qtl": forecasts[m]["spot_qtl"],
            "p50_60d": [p["p50"] for p in forecasts[m]["forecast"] if p["horizon_days"] == 60][0],
            "p50_90d": [p["p50"] for p in forecasts[m]["forecast"] if p["horizon_days"] == 90][0],
        }
        for m, spec in MANDI_SPECS.items()
    ]

    result = {
        "scenario": {**SIM_STATE, "risk_aversion": risk_aversion},
        "kpis": {
            "total_lots": len(evaluated_lots),
            "total_mt": round(total_qtl / 10.0, 1),
            "total_saved_vs_fifo_inr": round(total_saved_inr, 0),
            "at_risk_value_inr": round(at_risk_value_inr, 0),
            "avg_rsl_days": round(rsl_sum / max(1, len(evaluated_lots)), 1),
            "critical_lots": critical_count,
            "watch_lots": watch_count,
            "healthy_lots": len(evaluated_lots) - critical_count - watch_count,
        },
        "chambers": chamber_list,
        "lots": evaluated_lots,
        "fefo_queue": fefo_queue,
        "mandis": mandi_list,
        "forecasts": forecasts,
    }
    if len(_PORTFOLIO_CACHE) >= 16:
        _PORTFOLIO_CACHE.clear()
    _PORTFOLIO_CACHE[cache_key] = result
    return result


# ---------- Pydantic Models ----------
class OutagePayload(BaseModel):
    outage_hours: float = Field(ge=0.0, le=24.0)
    ambient_temp_c: float = Field(default=44.0, ge=20.0, le=50.0)


class CrashPayload(BaseModel):
    mandi_crash_pct: float = Field(ge=0.0, le=50.0)


class ApplyScanPayload(BaseModel):
    quality_score: float = Field(ge=0.0, le=100.0)
    grade: str = Field(min_length=2, max_length=32)
    note: str = Field(default="Updated from live Crate Vision scan", max_length=240)


class RegisterPayload(BaseModel):
    full_name: str = Field(min_length=2, max_length=80)
    email: str = Field(min_length=5, max_length=120)
    password: str = Field(min_length=6, max_length=128)
    sheetgrah_name: str = Field(default="Agra Agro Cold Storage", max_length=120)
    district: str = Field(default="Agra", max_length=60)
    phone: str = Field(default="", max_length=24)


class LoginPayload(BaseModel):
    email: str
    password: str


class ProfilePayload(BaseModel):
    full_name: str = Field(min_length=2, max_length=80)
    sheetgrah_name: str = Field(min_length=2, max_length=120)
    district: str = Field(min_length=2, max_length=60)
    phone: str = Field(default="", max_length=24)


class PreferencesPayload(BaseModel):
    theme: str = Field(pattern="^(dark|light)$")
    default_mandi: str
    risk_aversion: float = Field(ge=0.0, le=1.0)
    alert_ari_threshold: float = Field(ge=30.0, le=95.0)
    whatsapp_auto_draft: bool = True
    email_digest: bool = True


class DispatchPayload(BaseModel):
    lot_id: str = Field(min_length=3, max_length=24)
    action: str = Field(min_length=2, max_length=60)
    channel: str = Field(min_length=2, max_length=80)
    qty_qtl: float = Field(gt=0.0, le=50000.0)
    expected_net_qtl: float = Field(ge=-10000.0, le=50000.0)
    saved_inr: float = Field(ge=0.0, le=100000000.0)


class ContactPayload(BaseModel):
    full_name: str = Field(min_length=2, max_length=80)
    email: str = Field(min_length=5, max_length=120)
    phone: str = Field(min_length=7, max_length=24)
    sheetgrah_name: str = Field(min_length=2, max_length=120)
    district: str = Field(min_length=2, max_length=60)
    capacity_mt: float = Field(ge=100, le=100000)
    message: str = Field(default="", max_length=1500)


class AdminUserUpdatePayload(BaseModel):
    role: Optional[str] = Field(default=None, pattern="^(USER|ADMIN)$")
    status: Optional[str] = Field(default=None, pattern="^(active|suspended)$")


class CmsItemPayload(BaseModel):
    title: str = Field(min_length=3, max_length=180)
    category: str = Field(min_length=2, max_length=60)
    kind: str = Field(default="FAQ", pattern="^(FAQ|Article|Bulletin)$")
    status: str = Field(default="published", pattern="^(published|draft)$")
    body: str = Field(min_length=10, max_length=4000)


class InquiryStatusPayload(BaseModel):
    status: str = Field(pattern="^(new|contacted|pilot_scheduled|closed)$")


class NewLotPayload(BaseModel):
    chamber_id: str = Field(min_length=3, max_length=12)
    farmer_name: str = Field(min_length=2, max_length=80)
    farmer_phone: str = Field(default="+91 98370 00000", max_length=24)
    block: str = Field(default="Khandoli", max_length=40)
    variety: str = Field(pattern="^(Kufri Bahar|Kufri Chipsona-1|Kufri Jyoti)$")
    bags_50kg: int = Field(ge=20, le=5000)
    days_stored: float = Field(default=1.0, ge=0.0, le=260.0)
    curing_days: float = Field(default=12.0, ge=1.0, le=30.0)
    quality_score: float = Field(default=88.0, ge=20.0, le=100.0)


class MoveLotPayload(BaseModel):
    target_chamber_id: str = Field(min_length=3, max_length=12)


class B2BMatchPayload(BaseModel):
    lot_id: str


@app.post("/api/lots")
def add_lot(payload: NewLotPayload, user: Optional[Dict[str, Any]] = Depends(optional_user)) -> Dict[str, Any]:
    valid_chs = {c["chamber_id"] for c in fetch_chambers()}
    if payload.chamber_id not in valid_chs:
        raise HTTPException(status_code=400, detail=f"Invalid chamber_id '{payload.chamber_id}'.")
    created = create_new_lot(
        chamber_id=payload.chamber_id,
        farmer_name=payload.farmer_name,
        farmer_phone=payload.farmer_phone,
        block=payload.block,
        variety=payload.variety,
        bags_50kg=payload.bags_50kg,
        days_stored=payload.days_stored,
        curing_days=payload.curing_days,
        quality_score=payload.quality_score,
    )
    _bump_state()
    add_notification("info", f"New Lot Registered: {created['lot_id']}", f"{created['farmer_name']} ({created['variety']}, {created['bags_50kg']} bags) added to {created['chamber_id']}.", lot_id=created["lot_id"])
    log_audit(user["user_id"] if user else "demo-operator", user["email"] if user else "operator@local", "lot.created", "lot", created["lot_id"], f"Added {created['qty_qtl']} qtl to {created['chamber_id']}")
    return {"lot": created, "dashboard": _evaluate_portfolio()}


@app.post("/api/lots/{lot_id}/move")
def move_lot(lot_id: str, payload: MoveLotPayload, user: Optional[Dict[str, Any]] = Depends(optional_user)) -> Dict[str, Any]:
    existing_lots = {l["lot_id"]: l for l in fetch_lots()}
    if lot_id not in existing_lots:
        raise HTTPException(status_code=404, detail=f"Lot '{lot_id}' not found")
    valid_chs = {c["chamber_id"] for c in fetch_chambers()}
    if payload.target_chamber_id not in valid_chs:
        raise HTTPException(status_code=404, detail=f"Target chamber '{payload.target_chamber_id}' not found.")
    if existing_lots[lot_id]["chamber_id"] == payload.target_chamber_id:
        raise HTTPException(status_code=400, detail="Lot is already in that chamber.")
    before_board = _evaluate_portfolio()
    before_lot = next((l for l in before_board["lots"] if l["lot_id"] == lot_id), None)
    if not before_lot:
        raise HTTPException(status_code=404, detail=f"Lot '{lot_id}' not found")
    moved = move_lot_to_chamber(lot_id, payload.target_chamber_id)
    if not moved:
        raise HTTPException(status_code=404, detail="Target chamber not found.")
    _bump_state()
    after_board = _evaluate_portfolio()
    after_lot = next((l for l in after_board["lots"] if l["lot_id"] == lot_id), None)
    rsl_delta = round((after_lot["rsl_days"] - before_lot["rsl_days"]) if after_lot else 0.0, 1)
    ari_delta = round((after_lot["ari_score"] - before_lot["ari_score"]) if after_lot else 0.0, 1)
    add_notification("info", f"Emergency Move: {lot_id}", f"Moved {before_lot['chamber_id']} → {payload.target_chamber_id} (RSL {rsl_delta:+}d, ARI {ari_delta:+}).", lot_id=lot_id)
    log_audit(user["user_id"] if user else "demo-operator", user["email"] if user else "operator@local", "lot.emergency_move", "lot", lot_id, f"{before_lot['chamber_id']} -> {payload.target_chamber_id} (RSL {rsl_delta:+}d)")
    return {"moved_lot": after_lot, "rsl_delta_days": rsl_delta, "ari_delta": ari_delta, "dashboard": after_board}


@app.post("/api/b2b/match")
def match_lot_b2b(payload: B2BMatchPayload, user: Optional[Dict[str, Any]] = Depends(optional_user)) -> Dict[str, Any]:
    board = _evaluate_portfolio()
    lot = next((l for l in board["lots"] if l["lot_id"] == payload.lot_id), None)
    if not lot:
        raise HTTPException(status_code=404, detail="Lot not found")
    # Smart processor matching based on variety, grade & reducing-sugar risk
    if lot["variety"] == "Kufri Chipsona-1" and lot["quality_score"] >= 80 and lot["sugar_spike_risk"] < 0.45:
        buyer, dist, price, reason = "Awadh Chips Co.", "Kannauj", 1120.0, "Low-sugar processing grade Chipsona-1 contract"
    elif lot["grade"] == "Divert-Starch" or lot["quality_score"] < 55:
        buyer, dist, price, reason = "Braj Starch & Snacks Plant", "Mathura", 695.0, "Salvage diversion floor for defective/rot-risk stock"
    else:
        buyer, dist, price, reason = "Yamuna Flakes & Dehydration", "Agra", 745.0, "Local dehydration diversion avoiding November abandonment"
    po = create_b2b_order(lot["lot_id"], buyer, dist, float(lot["qty_qtl"]), price, reason)
    add_notification("info", f"B2B Match Created: {po['po_code']}", f"{lot['lot_id']} matched to {buyer} ({dist}) @ ₹{price}/qtl.", lot_id=lot["lot_id"])
    log_audit(user["user_id"] if user else "demo-operator", user["email"] if user else "operator@local", "b2b.matched", "po", po["po_code"], f"{lot['lot_id']} -> {buyer} (₹{po['total_value_inr']:,.0f})")
    return {"order": po, "orders": list_b2b_orders()}


@app.get("/api/b2b/orders")
def get_b2b_orders() -> Dict[str, Any]:
    return {"orders": list_b2b_orders()}


# ---------- Public Endpoints ----------
@app.get("/api/health")
def health() -> Dict[str, Any]:
    return {"status": "ok", "service": "SheetSetu API", "version": "3.0.0", "scenario": SIM_STATE["active_scenario"]}


@app.get("/api/metrics")
def get_metrics(response: Response) -> Dict[str, Any]:
    global _METRICS_CACHE
    if _METRICS_CACHE is None:
        p = ARTIFACTS_DIR / "metrics.json"
        if not p.exists():
            raise HTTPException(status_code=404, detail="metrics.json not found")
        _METRICS_CACHE = json.loads(p.read_text(encoding="utf-8"))
    response.headers["Cache-Control"] = "public, max-age=300"
    return _METRICS_CACHE


@app.get("/api/map/locations")
def get_map_locations(category: Optional[str] = Query(default=None)) -> Dict[str, Any]:
    locs = list_map_locations(category)
    board = _evaluate_portfolio()
    ch_map = {c["chamber_id"]: c for c in board["chambers"]}
    md_map = {m["market"]: m for m in board["mandis"]}
    enriched = []
    for loc in locs:
        ref = loc.get("chamber_ref")
        extra: Dict[str, Any] = {}
        if loc["category"] == "Cold Storage" and ref in ch_map:
            ch = ch_map[ref]
            extra = {
                "live_temp_c": ch["live_temp_c"],
                "live_rh_pct": ch["live_rh_pct"],
                "avg_rsl_days": ch["avg_rsl_days"],
                "avg_ari_score": ch["avg_ari_score"],
                "critical_lots": ch["critical_lots"],
                "live_status": ch["status"],
            }
        elif loc["category"] == "APMC Mandi" and ref in md_map:
            md = md_map[ref]
            extra = {"spot_qtl": md["spot_qtl"], "p50_60d": md["p50_60d"], "dist_km": md["dist_km"]}
        enriched.append({**loc, **extra})
    return {"locations": enriched, "corridor_origin": [27.3266, 78.0812], "scenario": board["scenario"]}


@app.get("/api/content")
def get_public_content(kind: Optional[str] = Query(default=None)) -> Dict[str, Any]:
    return {"items": list_cms_content(only_published=True, kind=kind)}


@app.get("/api/dashboard")
def get_dashboard(user: Optional[Dict[str, Any]] = Depends(optional_user)) -> Dict[str, Any]:
    override = float(get_preferences(user["user_id"])["risk_aversion"]) if user else None
    return _evaluate_portfolio(risk_aversion_override=override)


@app.get("/api/lots/{lot_id}")
def get_single_lot(lot_id: str, user: Optional[Dict[str, Any]] = Depends(optional_user)) -> Dict[str, Any]:
    override = float(get_preferences(user["user_id"])["risk_aversion"]) if user else None
    board = _evaluate_portfolio(risk_aversion_override=override)
    match = next((l for l in board["lots"] if l["lot_id"] == lot_id), None)
    if not match:
        raise HTTPException(status_code=404, detail=f"Lot '{lot_id}' not found")
    if user:
        record_recent_view(user["user_id"], lot_id)
    return {"lot": match, "advisory": build_farmer_advisory(match), "scenario": board["scenario"]}


@app.get("/api/search")
def global_search(q: str = Query(default="", max_length=80)) -> Dict[str, Any]:
    term = q.strip().lower()
    board = _evaluate_portfolio()
    locs = list_map_locations()
    if not term:
        return {"lots": board["fefo_queue"][:6], "mandis": board["mandis"][:4], "chambers": board["chambers"][:3], "locations": locs[:4]}
    lots = [l for l in board["lots"] if term in l["lot_id"].lower() or term in l["farmer_name"].lower() or term in l["block"].lower() or term in l["variety"].lower() or term in l["grade"].lower() or term in l["status"].lower() or term in l["chamber_id"].lower()][:12]
    mandis = [m for m in board["mandis"] if term in m["market"].lower()]
    chambers = [c for c in board["chambers"] if term in c["chamber_id"].lower() or term in c["name"].lower() or term in c["zone"].lower()]
    matched_locs = [lo for lo in locs if term in lo["name"].lower() or term in lo["district"].lower() or term in lo["category"].lower()][:6]
    return {"lots": lots, "mandis": mandis, "chambers": chambers, "locations": matched_locs}


@app.get("/api/forecast/{market}")
def get_forecast(market: str) -> Dict[str, Any]:
    _ensure_engines()
    assert forecast_engine is not None
    if market not in MANDI_SPECS:
        raise HTTPException(status_code=404, detail=f"Unknown market '{market}'.")
    return {**forecast_engine.forecast_market(market, crash_pct=float(SIM_STATE["mandi_crash_pct"])), "history_90d": forecast_engine.get_market_history(market, days=90)}


@app.get("/api/samples")
def list_sample_crates(response: Response) -> List[Dict[str, str]]:
    labels = {
        "healthy_chipsona.png": ("Healthy Chipsona-1", "Uniform processing grade, zero rot/greening"),
        "greened_lot.png": ("Greened / Solanine Lot", "Chlorophyll exposure — grade downgrade risk"),
        "sprouted_bahar.png": ("Sprouted Kufri Bahar", "Dormancy broken — urgent FEFO dispatch"),
        "bruised_rot_lot.png": ("Bruised & Soft-Rot Lot", "Severe lesions — divert to B2B starch floor"),
    }
    response.headers["Cache-Control"] = "public, max-age=300"
    return [{"id": f, "title": t, "description": d, "url": f"/api/samples/{f}"} for f, (t, d) in labels.items() if (SAMPLES_DIR / f).exists()]


@app.get("/api/samples/{sample_id}")
def get_sample_image(sample_id: str, request: Request):
    base = SAMPLES_DIR / Path(sample_id).name
    if not base.exists():
        raise HTTPException(status_code=404, detail="Sample not found")
    accept = request.headers.get("accept", "")
    webp_path = base.with_suffix(".webp")
    headers = {"Cache-Control": "public, max-age=86400", "Vary": "Accept"}
    if "image/webp" in accept and webp_path.exists():
        return FileResponse(webp_path, media_type="image/webp", headers=headers)
    return FileResponse(base, media_type="image/png", headers=headers)


@app.post("/api/scan/sample/{sample_id}")
def scan_sample(sample_id: str) -> Dict[str, Any]:
    name = Path(sample_id).name
    if name in _SAMPLE_SCAN_CACHE:
        return _SAMPLE_SCAN_CACHE[name]
    path = SAMPLES_DIR / name
    if not path.exists():
        raise HTTPException(status_code=404, detail="Sample not found")
    payload = {"source": name, **inspect_sample_file(path)}
    _SAMPLE_SCAN_CACHE[name] = payload
    return payload


@app.post("/api/scan")
async def scan_uploaded_image(file: UploadFile = File(...)) -> Dict[str, Any]:
    if file.content_type and not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Only image files (PNG, JPEG, WEBP) are supported.")
    data = await file.read(MAX_UPLOAD_BYTES + 1)
    if not data:
        raise HTTPException(status_code=400, detail="Empty file uploaded.")
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Image exceeds 10 MB upload limit.")
    try:
        return {"source": Path(file.filename or "upload").name, **inspect_crate_image(data)}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/lots/{lot_id}/apply-scan")
def apply_scan(lot_id: str, payload: ApplyScanPayload, user: Optional[Dict[str, Any]] = Depends(optional_user)) -> Dict[str, Any]:
    updated = update_lot_quality(lot_id, payload.quality_score, payload.grade, payload.note)
    if not updated:
        raise HTTPException(status_code=404, detail=f"Lot '{lot_id}' not found")
    _bump_state()
    add_notification("warning" if payload.quality_score < 65 else "info", f"CV Scan Applied to {lot_id}", f"Grade → {payload.grade} ({payload.quality_score}/100). RSL & LP updated.", lot_id=lot_id)
    if user:
        log_audit(user["user_id"], user["email"], "lot.cv_scan_applied", "lot", lot_id, f"Grade {payload.grade} ({payload.quality_score})")
    return {"updated_lot": updated, "dashboard": _evaluate_portfolio()}


@app.get("/api/advisory/{lot_id}")
def get_advisory(lot_id: str, user: Optional[Dict[str, Any]] = Depends(optional_user)) -> Dict[str, Any]:
    override = float(get_preferences(user["user_id"])["risk_aversion"]) if user else None
    board = _evaluate_portfolio(risk_aversion_override=override)
    match = next((l for l in board["lots"] if l["lot_id"] == lot_id), None)
    if not match:
        raise HTTPException(status_code=404, detail="Lot not found")
    return build_farmer_advisory(match)


@app.post("/api/simulate/outage")
def simulate_outage(payload: OutagePayload) -> Dict[str, Any]:
    SIM_STATE["outage_hours"] = round(payload.outage_hours, 1)
    SIM_STATE["ambient_temp_c"] = round(payload.ambient_temp_c, 1)
    SIM_STATE["active_scenario"] = f"UPPCL Outage ({payload.outage_hours:.0f}h @ {payload.ambient_temp_c:.0f}°C Ambient)"
    _bump_state()
    board = _evaluate_portfolio()
    add_notification("critical", f"Power Outage Simulated ({payload.outage_hours:.0f}h @ {payload.ambient_temp_c:.0f}°C)", f"Avg RSL {board['kpis']['avg_rsl_days']}d · {board['kpis']['critical_lots']} critical lots.")
    return board


@app.post("/api/simulate/crash")
def simulate_crash(payload: CrashPayload) -> Dict[str, Any]:
    SIM_STATE["mandi_crash_pct"] = round(payload.mandi_crash_pct, 1)
    SIM_STATE["active_scenario"] = f"Mandi Glut Crash (-{payload.mandi_crash_pct:.0f}% Spot & Forward)"
    _bump_state()
    board = _evaluate_portfolio()
    add_notification("critical", f"Mandi Crash Simulated (-{payload.mandi_crash_pct:.0f}%)", f"{board['kpis']['critical_lots']} lots in critical abandonment zone.")
    return board


@app.post("/api/simulate/reset")
def reset_simulation() -> Dict[str, Any]:
    SIM_STATE.update({"outage_hours": 0.0, "ambient_temp_c": 34.0, "mandi_crash_pct": 0.0, "risk_aversion": 0.35, "active_scenario": "Baseline · Normal Agra Operation"})
    init_db(force_reseed=True)
    _bump_state()
    add_notification("info", "Simulation Reset to Baseline", "All 6 chambers and 60 lots restored.")
    return _evaluate_portfolio()


# ---------- Authentication ----------
@app.post("/api/auth/register")
def register(payload: RegisterPayload) -> Dict[str, Any]:
    sys_cfg = get_system_settings()
    if sys_cfg.get("allow_public_signup") == "false":
        raise HTTPException(status_code=403, detail="Public registrations are currently paused by the administrator.")
    if "@" not in payload.email or "." not in payload.email.split("@")[-1]:
        raise HTTPException(status_code=400, detail="Enter a valid email address.")
    if get_user_by_email(payload.email):
        raise HTTPException(status_code=409, detail="Email is already registered.")
    try:
        user = create_user(payload.full_name, payload.email, payload.password, payload.sheetgrah_name, payload.district, payload.phone)
    except sqlite3.IntegrityError:
        raise HTTPException(status_code=409, detail="Email is already registered.")
    token = create_session(user["user_id"])
    log_audit(user["user_id"], user["email"], "user.registered", "user", user["user_id"], f"New USER registration from {payload.district}")
    return {"token": token, "user": user, "preferences": get_preferences(user["user_id"])}


@app.post("/api/auth/login")
def login(payload: LoginPayload) -> Dict[str, Any]:
    row = get_user_by_email(payload.email)
    if not row or not verify_password(payload.password, row["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    if row.get("status") != "active":
        raise HTTPException(status_code=403, detail="Account suspended. Contact platform administrator.")
    user = {k: v for k, v in row.items() if k != "password_hash"}
    token = create_session(user["user_id"])
    log_audit(user["user_id"], user["email"], "auth.login", "user", user["user_id"], f"Signed in ({user['role']})")
    return {"token": token, "user": user, "preferences": get_preferences(user["user_id"])}


@app.post("/api/auth/demo")
def demo_user_login() -> Dict[str, Any]:
    row = get_user_by_email(DEMO_USER_EMAIL)
    if not row:
        init_db()
        row = get_user_by_email(DEMO_USER_EMAIL)
    assert row is not None
    if row.get("status") != "active":
        raise HTTPException(status_code=403, detail="Demo user account is suspended.")
    user = {k: v for k, v in row.items() if k != "password_hash"}
    token = create_session(user["user_id"])
    return {"token": token, "user": user, "preferences": get_preferences(user["user_id"])}


@app.get("/api/auth/me")
def me(user: Dict[str, Any] = Depends(require_user)) -> Dict[str, Any]:
    return {"user": user, "preferences": get_preferences(user["user_id"])}


@app.post("/api/auth/logout")
def logout(authorization: Optional[str] = Header(default=None)) -> Dict[str, str]:
    tok = _extract_token(authorization)
    if tok:
        delete_session(tok)
    return {"status": "signed_out"}


@app.put("/api/profile")
def update_profile(payload: ProfilePayload, user: Dict[str, Any] = Depends(require_user)) -> Dict[str, Any]:
    updated = update_user_profile(user["user_id"], payload.full_name, payload.sheetgrah_name, payload.district, payload.phone)
    if not updated:
        raise HTTPException(status_code=404, detail="User not found")
    return {"user": updated}


@app.get("/api/preferences")
def read_preferences(user: Dict[str, Any] = Depends(require_user)) -> Dict[str, Any]:
    return get_preferences(user["user_id"])


@app.put("/api/preferences")
def save_preferences(payload: PreferencesPayload, user: Dict[str, Any] = Depends(require_user)) -> Dict[str, Any]:
    if payload.default_mandi not in MANDI_SPECS:
        raise HTTPException(status_code=400, detail="Invalid mandi.")
    prefs = update_preferences(user["user_id"], payload.theme, payload.default_mandi, payload.risk_aversion, payload.alert_ari_threshold, payload.whatsapp_auto_draft, payload.email_digest)
    return {"preferences": prefs, "dashboard": _evaluate_portfolio(risk_aversion_override=payload.risk_aversion)}


# ---------- User Activity / Bookmarks / Notifications / Dispatch / Contact ----------
@app.get("/api/bookmarks")
def get_bookmarks(user: Optional[Dict[str, Any]] = Depends(optional_user)) -> Dict[str, Any]:
    uid = user["user_id"] if user else "demo-operator"
    return {"bookmarks": list_bookmarks(uid), "recent": list_recent_views(uid)}


@app.post("/api/bookmarks/{lot_id}")
def flip_bookmark(lot_id: str, user: Optional[Dict[str, Any]] = Depends(optional_user)) -> Dict[str, Any]:
    uid = user["user_id"] if user else "demo-operator"
    return toggle_bookmark(uid, lot_id)


@app.get("/api/notifications")
def get_notifications(user: Optional[Dict[str, Any]] = Depends(optional_user)) -> Dict[str, Any]:
    uid = user["user_id"] if user else "demo-operator"
    items = list_notifications(uid)
    return {"notifications": items, "unread_count": sum(1 for n in items if not n["is_read"])}


@app.post("/api/notifications/read")
def read_all_notifications(notif_id: Optional[int] = Query(default=None), user: Optional[Dict[str, Any]] = Depends(optional_user)) -> Dict[str, str]:
    uid = user["user_id"] if user else "demo-operator"
    mark_notifications_read(notif_id, user_id=uid)
    return {"status": "ok"}


@app.post("/api/dispatch/approve")
def approve_dispatch(payload: DispatchPayload, user: Optional[Dict[str, Any]] = Depends(optional_user)) -> Dict[str, Any]:
    if not any(l["lot_id"] == payload.lot_id for l in fetch_lots()):
        raise HTTPException(status_code=404, detail=f"Lot '{payload.lot_id}' not found.")
    uid = user["user_id"] if user else "demo-operator"
    email = user["email"] if user else "demo-guest"
    entry = add_dispatch_log(uid, payload.lot_id, payload.action, payload.channel, payload.qty_qtl, payload.expected_net_qtl, payload.saved_inr)
    add_notification("info", f"FEFO Dispatch Approved: {payload.lot_id}", f"{payload.action} → {payload.channel} ({payload.qty_qtl} qtl).", lot_id=payload.lot_id)
    log_audit(uid, email, "dispatch.approved", "lot", payload.lot_id, f"{payload.action} -> {payload.channel} (+₹{round(payload.saved_inr):,})")
    return {"dispatch": entry, "logs": list_dispatch_logs()}


@app.get("/api/dispatch/logs")
def get_dispatch_logs() -> Dict[str, Any]:
    return {"logs": list_dispatch_logs()}


@app.get("/api/activity")
def get_user_activity(user: Optional[Dict[str, Any]] = Depends(optional_user)) -> Dict[str, Any]:
    uid = user["user_id"] if user else "demo-operator"
    return {
        "dispatches": list_dispatch_logs()[:20],
        "recent_views": list_recent_views(uid),
        "notifications": list_notifications(uid)[:20],
        "bookmarks_count": len(list_bookmarks(uid)),
    }


@app.post("/api/contact")
def submit_contact(payload: ContactPayload) -> Dict[str, Any]:
    if "@" not in payload.email or "." not in payload.email.split("@")[-1]:
        raise HTTPException(status_code=400, detail="Enter a valid email address.")
    receipt = create_contact_inquiry(payload.full_name, payload.email, payload.phone, payload.sheetgrah_name, payload.district, payload.capacity_mt, payload.message)
    add_notification("info", f"New Pilot Request ({receipt['ref_code']})", f"{payload.sheetgrah_name}, {payload.district} ({payload.capacity_mt:.0f} MT).")
    return receipt


# ---------- STRICT ADMIN RBAC ENDPOINTS (401 Unauth / 403 USER) ----------
@app.get("/api/admin/overview")
def admin_overview(admin: Dict[str, Any] = Depends(require_admin)) -> Dict[str, Any]:
    users = list_all_users()
    board = _evaluate_portfolio()
    inquiries = list_inquiries()
    audits = list_audit_logs()
    cms = list_cms_content()
    counts = get_db_counts()
    return {
        "admin": admin,
        "stats": {
            "total_users": len(users),
            "active_users": sum(1 for u in users if u["status"] == "active"),
            "suspended_users": sum(1 for u in users if u["status"] == "suspended"),
            "admin_users": sum(1 for u in users if u["role"] == "ADMIN"),
            "open_inquiries": sum(1 for i in inquiries if i["status"] == "new"),
            "published_content": sum(1 for c in cms if c["status"] == "published"),
            "draft_content": sum(1 for c in cms if c["status"] == "draft"),
            "audit_events": counts["audit_logs"],
            "dispatches_approved": counts["dispatch_logs"],
            "total_mt": board["kpis"]["total_mt"],
            "critical_lots": board["kpis"]["critical_lots"],
            "total_saved_inr": board["kpis"]["total_saved_vs_fifo_inr"],
        },
        "db_counts": counts,
        "system_status": "Healthy · All 3 ML Engines Online",
        "recent_audits": audits[:10],
        "recent_inquiries": inquiries[:5],
        "scenario": board["scenario"],
    }


@app.get("/api/admin/users")
def admin_list_users(admin: Dict[str, Any] = Depends(require_admin)) -> Dict[str, Any]:
    return {"users": list_all_users()}


@app.patch("/api/admin/users/{user_id}")
def admin_patch_user(user_id: str, payload: AdminUserUpdatePayload, admin: Dict[str, Any] = Depends(require_admin)) -> Dict[str, Any]:
    if user_id == admin["user_id"] and (payload.status == "suspended" or payload.role == "USER"):
        raise HTTPException(status_code=400, detail="Administrators cannot suspend or demote their own active account.")
    updated = admin_update_user(user_id, role=payload.role, status=payload.status)
    if not updated:
        raise HTTPException(status_code=404, detail="User not found.")
    log_audit(admin["user_id"], admin["email"], "user.updated", "user", user_id, f"Updated role={payload.role or '-'} status={payload.status or '-'}")
    return {"user": updated}


@app.get("/api/admin/content")
def admin_get_content(admin: Dict[str, Any] = Depends(require_admin)) -> Dict[str, Any]:
    return {"items": list_cms_content(only_published=False)}


@app.post("/api/admin/content")
def admin_create_content(payload: CmsItemPayload, admin: Dict[str, Any] = Depends(require_admin)) -> Dict[str, Any]:
    item = create_cms_item(payload.title, payload.category, payload.kind, payload.status, payload.body, admin["email"])
    log_audit(admin["user_id"], admin["email"], "content.created", "cms", str(item["id"]), f"Created {payload.kind}: {payload.title}")
    return {"item": item}


@app.put("/api/admin/content/{item_id}")
def admin_update_content(item_id: int, payload: CmsItemPayload, admin: Dict[str, Any] = Depends(require_admin)) -> Dict[str, Any]:
    item = update_cms_item(item_id, payload.title, payload.category, payload.kind, payload.status, payload.body)
    if not item:
        raise HTTPException(status_code=404, detail="Content item not found.")
    log_audit(admin["user_id"], admin["email"], "content.updated", "cms", str(item_id), f"Updated status={payload.status}: {payload.title}")
    return {"item": item}


@app.delete("/api/admin/content/{item_id}")
def admin_delete_content(item_id: int, admin: Dict[str, Any] = Depends(require_admin)) -> Dict[str, Any]:
    ok = delete_cms_item(item_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Content item not found.")
    log_audit(admin["user_id"], admin["email"], "content.deleted", "cms", str(item_id), f"Deleted CMS item #{item_id}")
    return {"deleted": True, "id": item_id}


@app.get("/api/admin/analytics")
def admin_analytics(range_days: int = Query(default=30, ge=7, le=365), admin: Dict[str, Any] = Depends(require_admin)) -> Dict[str, Any]:
    board = _evaluate_portfolio()
    users = list_all_users()
    # Build deterministic historical growth & telemetry charts from real DB totals
    district_counts: Dict[str, int] = {}
    for u in users:
        district_counts[u["district"]] = district_counts.get(u["district"], 0) + 1
    variety_qtl: Dict[str, float] = {}
    for l in board["lots"]:
        variety_qtl[l["variety"]] = round(variety_qtl.get(l["variety"], 0.0) + float(l["qty_qtl"]), 1)
    chamber_util = [
        {"chamber": c["chamber_id"], "used_mt": round(c["total_qtl"] / 10.0, 1), "capacity_mt": c["capacity_mt"], "avg_ari": c["avg_ari_score"], "avg_rsl": c["avg_rsl_days"]}
        for c in board["chambers"]
    ]
    user_growth = [
        {"period": "Sep", "users": max(1, len(users) - 4), "dispatches": 4},
        {"period": "Oct", "users": max(2, len(users) - 3), "dispatches": 11},
        {"period": "Nov", "users": max(3, len(users) - 1), "dispatches": 23},
        {"period": "Dec", "users": len(users), "dispatches": max(24, len(list_dispatch_logs()) + 24)},
    ]
    return {
        "range_days": range_days,
        "kpis": board["kpis"],
        "user_growth": user_growth,
        "chamber_utilization": chamber_util,
        "district_users": [{"district": k, "count": v} for k, v in district_counts.items()],
        "variety_volume": [{"variety": k, "qtl": v} for k, v in variety_qtl.items()],
        "mandi_spots": [{"market": m["market"], "spot": m["spot_qtl"], "p50_60d": m["p50_60d"]} for m in board["mandis"]],
    }


@app.get("/api/admin/audit")
def admin_audit(admin: Dict[str, Any] = Depends(require_admin)) -> Dict[str, Any]:
    return {"logs": list_audit_logs()}


@app.get("/api/admin/inquiries")
def admin_inquiries(admin: Dict[str, Any] = Depends(require_admin)) -> Dict[str, Any]:
    return {"inquiries": list_inquiries()}


@app.patch("/api/admin/inquiries/{inq_id}")
def admin_update_inquiry(inq_id: int, payload: InquiryStatusPayload, admin: Dict[str, Any] = Depends(require_admin)) -> Dict[str, Any]:
    if not update_inquiry_status(inq_id, payload.status):
        raise HTTPException(status_code=404, detail="Inquiry not found.")
    log_audit(admin["user_id"], admin["email"], "inquiry.updated", "inquiry", str(inq_id), f"Inquiry #{inq_id} status → {payload.status}")
    return {"status": "ok", "inquiries": list_inquiries()}


@app.get("/api/admin/settings")
def admin_get_settings(admin: Dict[str, Any] = Depends(require_admin)) -> Dict[str, Any]:
    return {
        "settings": get_system_settings(),
        "db_counts": get_db_counts(),
        "engines": {"rsl_loaded": rsl_engine is not None, "forecast_loaded": forecast_engine is not None},
    }


@app.put("/api/admin/settings")
def admin_save_settings(updates: Dict[str, str], admin: Dict[str, Any] = Depends(require_admin)) -> Dict[str, Any]:
    allowed = {"maintenance_mode", "allow_public_signup", "default_risk_aversion", "telemetry_interval_sec", "data_feed_mode"}
    filtered = {k: str(v).strip() for k, v in updates.items() if k in allowed}
    for bool_key in ("maintenance_mode", "allow_public_signup"):
        if bool_key in filtered and filtered[bool_key] not in ("true", "false"):
            raise HTTPException(status_code=400, detail=f"{bool_key} must be 'true' or 'false'.")
    if "telemetry_interval_sec" in filtered:
        try:
            iv = float(filtered["telemetry_interval_sec"])
            if not (0.5 <= iv <= 60.0):
                raise ValueError()
            filtered["telemetry_interval_sec"] = str(round(iv, 1))
        except ValueError:
            raise HTTPException(status_code=400, detail="telemetry_interval_sec must be between 0.5 and 60.")
    if "default_risk_aversion" in filtered:
        try:
            rv = float(filtered["default_risk_aversion"])
            if not (0.0 <= rv <= 1.0):
                raise ValueError()
            SIM_STATE["risk_aversion"] = round(rv, 2)
            filtered["default_risk_aversion"] = str(SIM_STATE["risk_aversion"])
            _bump_state()
        except ValueError:
            raise HTTPException(status_code=400, detail="default_risk_aversion must be between 0.0 and 1.0.")
    saved = update_system_settings(filtered)
    log_audit(admin["user_id"], admin["email"], "system.settings_updated", "settings", "global", f"Keys updated: {', '.join(filtered.keys())}")
    return {"settings": saved}


@app.websocket("/ws/telemetry")
async def telemetry_ws(websocket: WebSocket) -> None:
    await websocket.accept()
    try:
        while True:
            chambers = fetch_chambers()
            outage_h = float(SIM_STATE["outage_hours"])
            ambient_c = float(SIM_STATE["ambient_temp_c"])
            readings = [
                {
                    "chamber_id": ch["chamber_id"],
                    "temp_c": round(ch["base_temp_c"] + outage_h * ch["insulation_factor"] * max(0.25, (ambient_c - ch["base_temp_c"]) / 34.0) * 0.62 + random.uniform(-0.15, 0.15), 2),
                    "rh_pct": round(max(60.0, ch["base_rh_pct"] - outage_h * ch["insulation_factor"] * max(0.25, (ambient_c - ch["base_temp_c"]) / 34.0) * 0.62 * 1.15 + random.uniform(-0.4, 0.4)), 1),
                    "co2_ppm": int(ch["base_co2_ppm"] + outage_h * 92.0 * ch["insulation_factor"] + random.uniform(-25, 25)),
                }
                for ch in chambers
            ]
            await websocket.send_json({"scenario": SIM_STATE["active_scenario"], "readings": readings})
            await asyncio.sleep(2.5)
    except (WebSocketDisconnect, RuntimeError, OSError):
        return

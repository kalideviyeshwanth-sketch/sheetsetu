"""
Engine 3b: Prescriptive Dispatch & Abandonment-Risk Optimizer
Solves a real Linear Program (scipy.optimize.linprog / HiGHS) per lot to allocate
quintals across Sell-Now mandis, Hold horizons (30/60/90d), and B2B Dehydration/Starch
diversion—maximizing risk-adjusted net profit net of UP freight, sheetgrah rent,
mandi fees, and ML-predicted biological shrinkage.
"""

from __future__ import annotations

from typing import Dict, Any, List

import numpy as np
from scipy.optimize import linprog

from ml.data_gen import MANDI_SPECS, VARIETY_SPECS

RENT_INR_PER_QTL_MONTH = 30.0          # ~INR 130 / 50-kg packet / ~8.5 month storage season
FREIGHT_INR_PER_QTL_KM = 0.42          # UP diesel truck freight proxy (base + per km)
FREIGHT_BASE_LOADING_QTL = 32.0        # Loading/unloading + handling per quintal
DEHYDRATION_FLOOR_INR_QTL = 710.0      # B2B processor / dehydration / starch salvage floor


def freight_cost_per_qtl(market: str) -> float:
    spec = MANDI_SPECS[market]
    return round(FREIGHT_BASE_LOADING_QTL + spec["dist_km"] * FREIGHT_INR_PER_QTL_KM, 1)


def grade_multiplier_from_quality(quality_score: float, sugar_risk: float, variety: str) -> float:
    base = 1.08 if quality_score >= 85 else 1.00 if quality_score >= 70 else 0.84 if quality_score >= 50 else 0.62
    # Processing variety (Chipsona-1) loses sharp premium if low-temp sweetening hits
    if variety == "Kufri Chipsona-1" and sugar_risk > 0.45:
        base *= 0.82
    elif sugar_risk > 0.65:
        base *= 0.90
    return round(base, 3)


def optimize_lot(
    lot: Dict[str, Any],
    rsl_pred: Dict[str, float],
    forecasts: Dict[str, Dict[str, Any]],
    risk_aversion: float = 0.35,
) -> Dict[str, Any]:
    """
    Evaluate all feasible Sell-Now, Hold, and Divert options for a single farmer lot
    and solve optimal allocation with SciPy HiGHS LP.
    """
    qty = float(lot["qty_qtl"])
    variety = lot["variety"]
    days_stored = float(lot["days_stored"])
    quality = float(lot["quality_score"])
    rsl_days = float(rsl_pred["rsl_days"])
    shrink_total_pct = float(rsl_pred["shrinkage_pct"])
    sugar_risk = float(rsl_pred["sugar_spike_risk"])

    cult_cost = VARIETY_SPECS[variety]["cultivation_cost_qtl"]
    accrued_rent = (days_stored / 30.0) * RENT_INR_PER_QTL_MONTH
    break_even_qtl = round(cult_cost + accrued_rent, 1)

    g_mult = grade_multiplier_from_quality(quality, sugar_risk, variety)

    options: List[Dict[str, Any]] = []

    # 1. Sell-Now options across all 6 UP / hub mandis
    for market, spec in MANDI_SPECS.items():
        spot = float(forecasts[market]["spot_qtl"])
        gross = spot * g_mult
        freight = freight_cost_per_qtl(market)
        fee = gross * spec["fee_pct"]
        net = gross - freight - fee - accrued_rent
        options.append(
            {
                "id": f"SELL_NOW::{market}",
                "action": "Sell Now",
                "channel": market,
                "horizon_days": 0,
                "gross_price_qtl": round(gross, 1),
                "p10_net_qtl": round(net, 1),
                "expected_net_qtl": round(net, 1),
                "p90_net_qtl": round(net, 1),
                "freight_qtl": freight,
                "extra_rent_qtl": 0.0,
                "risk_adj_net_qtl": round(net, 1),
                "feasible": True,
                "max_share": 1.0,
            }
        )

    # 2. B2B Dehydration / Starch Diversion floor (no long-haul freight, salvages defective/sweetened stock)
    divert_gross = DEHYDRATION_FLOOR_INR_QTL * (0.94 if quality < 45 else 1.0)
    divert_net = divert_gross - 22.0 - accrued_rent
    options.append(
        {
            "id": "DIVERT::B2B_DEHYDRATION",
            "action": "Divert B2B",
            "channel": "B2B Dehydration / Starch",
            "horizon_days": 0,
            "gross_price_qtl": round(divert_gross, 1),
            "p10_net_qtl": round(divert_net, 1),
            "expected_net_qtl": round(divert_net, 1),
            "p90_net_qtl": round(divert_net, 1),
            "freight_qtl": 22.0,
            "extra_rent_qtl": 0.0,
            "risk_adj_net_qtl": round(divert_net, 1),
            "feasible": True,
            "max_share": 1.0,
        }
    )

    # 3. Hold 30 / 60 / 90 days at top 3 regional markets (Agra, Kanpur, Delhi Azadpur)
    # Feasible only if biological RSL exceeds horizon + 10-day safety buffer
    hold_markets = ["Agra", "Kanpur", "Delhi Azadpur"]
    for h_days in [30, 60, 90]:
        feasible = rsl_days >= (h_days + 10.0)
        extra_rent = (h_days / 30.0) * RENT_INR_PER_QTL_MONTH
        extra_shrink_frac = min(0.20, (shrink_total_pct * 0.01) * (h_days / max(45.0, days_stored + h_days)) + 0.012 * (h_days / 30.0))
        spoil_penalty = 0.0 if feasible else 280.0

        for market in hold_markets:
            fc = [p for p in forecasts[market]["forecast"] if p["horizon_days"] == h_days][0]
            spec = MANDI_SPECS[market]
            freight = freight_cost_per_qtl(market)

            g_p10 = fc["p10"] * g_mult * (1.0 - extra_shrink_frac)
            g_p50 = fc["p50"] * g_mult * (1.0 - extra_shrink_frac)
            g_p90 = fc["p90"] * g_mult * (1.0 - extra_shrink_frac)

            n_p10 = g_p10 - freight - g_p10 * spec["fee_pct"] - accrued_rent - extra_rent - spoil_penalty
            n_p50 = g_p50 - freight - g_p50 * spec["fee_pct"] - accrued_rent - extra_rent - spoil_penalty
            n_p90 = g_p90 - freight - g_p90 * spec["fee_pct"] - accrued_rent - extra_rent - spoil_penalty

            # Risk-adjusted expected net value penalizing downside spread
            risk_adj = n_p50 - risk_aversion * max(0.0, n_p50 - n_p10)
            options.append(
                {
                    "id": f"HOLD_{h_days}::{market}",
                    "action": f"Hold {h_days}d",
                    "channel": market,
                    "horizon_days": h_days,
                    "gross_price_qtl": round(fc["p50"] * g_mult, 1),
                    "p10_net_qtl": round(n_p10, 1),
                    "expected_net_qtl": round(n_p50, 1),
                    "p90_net_qtl": round(n_p90, 1),
                    "freight_qtl": freight,
                    "extra_rent_qtl": round(extra_rent, 1),
                    "risk_adj_net_qtl": round(risk_adj, 1),
                    "feasible": feasible,
                    # Diversification cap: at most 75% held on speculative future horizon
                    "max_share": 0.75 if feasible else 0.0,
                }
            )

    # Solve LP: maximize sum(risk_adj_net_qtl * q_k) s.t. sum(q_k) == qty, 0 <= q_k <= max_share * qty
    feasible_opts = [o for o in options if o["feasible"]]
    c = np.array([-o["risk_adj_net_qtl"] for o in feasible_opts], dtype=float)
    A_eq = np.ones((1, len(feasible_opts)), dtype=float)
    b_eq = np.array([qty], dtype=float)
    bounds = [(0.0, o["max_share"] * qty) for o in feasible_opts]

    res = linprog(c, A_eq=A_eq, b_eq=b_eq, bounds=bounds, method="highs")

    allocations = []
    if res.success:
        for opt, alloc_qty in zip(feasible_opts, res.x):
            if alloc_qty >= 0.5:
                allocations.append(
                    {
                        "action": opt["action"],
                        "channel": opt["channel"],
                        "horizon_days": opt["horizon_days"],
                        "qty_qtl": round(float(alloc_qty), 1),
                        "share_pct": round(float(alloc_qty / qty * 100.0), 1),
                        "net_inr_qtl": opt["expected_net_qtl"],
                        "risk_adj_inr_qtl": opt["risk_adj_net_qtl"],
                    }
                )
    allocations.sort(key=lambda a: a["qty_qtl"], reverse=True)
    best_opt = max(feasible_opts, key=lambda o: o["risk_adj_net_qtl"])

    # Baseline FIFO comparison: farmer naively holds in Agra till late window (90d) or until spoilage
    agra_90 = [o for o in options if o["id"] == "HOLD_90::Agra"][0]
    fifo_net_qtl = agra_90["expected_net_qtl"]
    fefo_net_qtl = sum(a["net_inr_qtl"] * (a["share_pct"] / 100.0) for a in allocations) if allocations else best_opt["expected_net_qtl"]

    gain_inr_total = round(max(0.0, (fefo_net_qtl - fifo_net_qtl) * qty), 0)

    # Abandonment Risk Index (ARI: 0..100)
    # Drivers: deep negative cashflow vs storage rent, collapsing RSL, sugar spike, poor quality
    best_spot_cash = max(o["gross_price_qtl"] - o["freight_qtl"] for o in options if o["horizon_days"] == 0)
    rent_to_value = accrued_rent / max(200.0, best_spot_cash)
    margin_deficit = max(0.0, (cult_cost - best_spot_cash) / cult_cost)
    rsl_urgency = max(0.0, (90.0 - rsl_days) / 90.0)
    ari = float(
        np.clip(
            18.0
            + 42.0 * min(1.0, rent_to_value * 1.9)
            + 38.0 * min(1.0, margin_deficit * 1.55)
            + 32.0 * rsl_urgency
            + 18.0 * sugar_risk
            + (100.0 - quality) * 0.25
            - (18.0 if best_opt["expected_net_qtl"] > -120.0 else 0.0),
            5.0,
            99.0,
        )
    )

    # Cashflow break-even vs full economic break-even
    abandon_status = "CRITICAL" if ari >= 72 else "WATCH" if ari >= 50 else "HEALTHY"
    salvage_deadline_days = int(max(5, min(120, round(rsl_days - 14.0))))

    sell_now_routes = sorted(
        [o for o in options if o["horizon_days"] == 0],
        key=lambda o: o["expected_net_qtl"],
        reverse=True,
    )

    return {
        "lot_id": lot["lot_id"],
        "break_even_qtl": break_even_qtl,
        "accrued_rent_qtl": round(accrued_rent, 1),
        "grade_multiplier": g_mult,
        "best_action": allocations[0]["action"] if allocations else best_opt["action"],
        "best_channel": allocations[0]["channel"] if allocations else best_opt["channel"],
        "expected_net_qtl": round(fefo_net_qtl, 1),
        "fifo_net_qtl": round(fifo_net_qtl, 1),
        "gain_vs_fifo_inr": gain_inr_total,
        "ari_score": round(ari, 1),
        "status": abandon_status,
        "salvage_deadline_days": salvage_deadline_days,
        "allocations": allocations,
        "route_table": sell_now_routes,
        "hold_options": [o for o in options if o["horizon_days"] > 0],
    }

"""
SQLite Database Layer + RBAC + CMS + Audit Logs + Map Locations
Roles: USER, ADMIN
Account statuses: active, suspended
Never hardcodes admin passwords in source or frontend code.
Initial admin bootstrap (when env SHEETSETU_ADMIN_PASSWORD is absent) generates a CSPRNG secret
written strictly to local gitignored backend/.admin_bootstrap_credentials.txt.
"""

from __future__ import annotations

from contextlib import contextmanager
import os
import secrets
import sqlite3
from pathlib import Path
from typing import Any, Dict, Iterator, List, Optional

import numpy as np

from backend.auth import generate_session_token, hash_password, is_expired, utc_now_iso

DB_PATH = Path(__file__).resolve().parent / "sheetsetu.db"
ADMIN_BOOTSTRAP_FILE = Path(__file__).resolve().parent / ".admin_bootstrap_credentials.txt"

DEMO_USER_EMAIL = "arjun.sharma@agrasheetgrah.in"
DEMO_USER_PASSWORD = "SheetSetu#2026"

CHAMBER_SEED = [
    {"chamber_id": "CH-01", "name": "Chamber 1 · North Table Bay", "zone": "Table", "capacity_mt": 850, "target_temp_c": 3.0, "base_temp_c": 3.1, "base_rh_pct": 91.5, "base_co2_ppm": 1220, "door_events_day": 2, "insulation_factor": 0.92},
    {"chamber_id": "CH-02", "name": "Chamber 2 · Chipsona Processing", "zone": "Processing", "capacity_mt": 900, "target_temp_c": 9.0, "base_temp_c": 8.6, "base_rh_pct": 90.0, "base_co2_ppm": 1180, "door_events_day": 2, "insulation_factor": 1.00},
    {"chamber_id": "CH-03", "name": "Chamber 3 · South Loading Dock", "zone": "Table", "capacity_mt": 820, "target_temp_c": 3.0, "base_temp_c": 4.9, "base_rh_pct": 85.0, "base_co2_ppm": 1950, "door_events_day": 6, "insulation_factor": 1.28},
    {"chamber_id": "CH-04", "name": "Chamber 4 · West Deep Hold", "zone": "Dual-Purpose", "capacity_mt": 780, "target_temp_c": 3.5, "base_temp_c": 3.4, "base_rh_pct": 92.2, "base_co2_ppm": 1340, "door_events_day": 1, "insulation_factor": 0.85},
    {"chamber_id": "CH-05", "name": "Chamber 5 · Cold-Sweetening Risk", "zone": "Processing", "capacity_mt": 800, "target_temp_c": 9.0, "base_temp_c": 4.8, "base_rh_pct": 88.5, "base_co2_ppm": 1680, "door_events_day": 4, "insulation_factor": 1.15},
    {"chamber_id": "CH-06", "name": "Chamber 6 · Legacy Old Wing", "zone": "Table", "capacity_mt": 850, "target_temp_c": 3.0, "base_temp_c": 5.8, "base_rh_pct": 81.5, "base_co2_ppm": 2380, "door_events_day": 5, "insulation_factor": 1.42},
]

FARMER_NAMES = [
    "Ramesh Yadav", "Suresh Tiwari", "Dinesh Pal", "Mahesh Sharma", "Rajesh Verma",
    "Harish Rajput", "Kamlesh Kushwaha", "Naresh Baghel", "Sunil Chaudhary", "Anil Kumar",
    "Brijesh Singh", "Pramod Upadhyay", "Devendra Jat", "Yogesh Mishra", "Vinod Agarwal",
    "Satish Chauhan", "Mukesh Dixit", "Ashok Rawat", "Gopal Pathak", "Ravi Thakur",
]

AGRA_BLOCKS = ["Khandoli", "Fatehabad", "Shamsabad", "Etmadpur", "Kiraoli", "Bah", "Kheragarh", "Bichpuri"]

# Real UP Geospatial Locations for Interactive Leaflet Map
MAP_LOCATIONS_SEED = [
    {"loc_id": "CS-KHA", "name": "Khandoli Agro Sheetgrah", "category": "Cold Storage", "district": "Agra", "lat": 27.3266, "lon": 78.0812, "capacity_mt": 5000, "status": "Active", "chamber_ref": "CH-01", "phone": "+91 98370 11224", "notes": "Primary pilot site. 6 chambers, Kufri Bahar & Chipsona-1."},
    {"loc_id": "CS-FAT", "name": "Fatehabad Kisan Cold Chain", "category": "Cold Storage", "district": "Agra", "lat": 27.0185, "lon": 78.3037, "capacity_mt": 6200, "status": "Active", "chamber_ref": "CH-02", "phone": "+91 98371 44510", "notes": "High processing-grade intake near Yamuna belt."},
    {"loc_id": "CS-SHA", "name": "Shamsabad Freeze Hub", "category": "Cold Storage", "district": "Agra", "lat": 27.0124, "lon": 78.1201, "capacity_mt": 4800, "status": "Watch", "chamber_ref": "CH-03", "phone": "+91 98372 30912", "notes": "Elevated feeder outage frequency in May–June."},
    {"loc_id": "CS-ETM", "name": "Etmadpur Heritage Storage", "category": "Cold Storage", "district": "Agra", "lat": 27.2321, "lon": 78.2035, "capacity_mt": 7100, "status": "Critical", "chamber_ref": "CH-06", "phone": "+91 98373 88102", "notes": "Legacy insulation wing — prioritized for FEFO dispatch."},
    {"loc_id": "CS-KIR", "name": "Kiraoli Cooperative Cold", "category": "Cold Storage", "district": "Agra", "lat": 27.1436, "lon": 77.7812, "capacity_mt": 3900, "status": "Active", "chamber_ref": "CH-04", "phone": "+91 98374 55211", "notes": "Strong deep-hold insulation; low shrinkage profile."},
    {"loc_id": "CS-BAH", "name": "Bah Rural Sheetgrah", "category": "Cold Storage", "district": "Agra", "lat": 26.8682, "lon": 78.5997, "capacity_mt": 4400, "status": "Watch", "chamber_ref": "CH-05", "phone": "+91 98375 21900", "notes": "Mixed table & processing varieties; LTS watch active."},
    {"loc_id": "MD-AGR", "name": "Agra APMC Mandi", "category": "APMC Mandi", "district": "Agra", "lat": 27.1767, "lon": 78.0081, "capacity_mt": 12000, "status": "Open", "chamber_ref": "Agra", "phone": "0562-2460101", "notes": "Primary district auction benchmark (18 km avg haul)."},
    {"loc_id": "MD-FAR", "name": "Farrukhabad Potato Mandi", "category": "APMC Mandi", "district": "Farrukhabad", "lat": 27.3819, "lon": 79.5840, "capacity_mt": 18000, "status": "Open", "chamber_ref": "Farrukhabad", "phone": "05692-234112", "notes": "Major central-west UP arrival hub (165 km)."},
    {"loc_id": "MD-KAN", "name": "Kanpur Chakarpur Mandi", "category": "APMC Mandi", "district": "Kanpur", "lat": 26.4499, "lon": 80.3319, "capacity_mt": 22000, "status": "Open", "chamber_ref": "Kanpur", "phone": "0512-2589011", "notes": "High wholesale liquidity & regional rail dispatch (278 km)."},
    {"loc_id": "MD-LKO", "name": "Lucknow Dubagga Mandi", "category": "APMC Mandi", "district": "Lucknow", "lat": 26.8467, "lon": 80.9462, "capacity_mt": 16500, "status": "Open", "chamber_ref": "Lucknow", "phone": "0522-2411200", "notes": "State capital consumption demand node (335 km)."},
    {"loc_id": "MD-DEL", "name": "Delhi Azadpur Mandi", "category": "APMC Mandi", "district": "Delhi", "lat": 28.7161, "lon": 77.1742, "capacity_mt": 35000, "status": "Open", "chamber_ref": "Delhi Azadpur", "phone": "011-27671100", "notes": "Asia's largest wholesale hub — premium net margin target (235 km)."},
    {"loc_id": "MD-KOL", "name": "Kolkata Koley Market Hub", "category": "APMC Mandi", "district": "Kolkata", "lat": 22.5726, "lon": 88.3639, "capacity_mt": 28000, "status": "Open", "chamber_ref": "Kolkata", "phone": "033-22193340", "notes": "Long-haul east-corridor rail/truck arbitrage node (1,280 km)."},
    {"loc_id": "PR-AGR", "name": "Yamuna Flakes & Dehydration", "category": "B2B Processor", "district": "Agra", "lat": 27.2110, "lon": 78.0550, "capacity_mt": 1400, "status": "Buying", "chamber_ref": None, "phone": "+91 98376 77100", "notes": "Guaranteed salvage floor (₹710/qtl) for high-sugar/Table-B lots."},
    {"loc_id": "PR-MAT", "name": "Braj Starch & Snacks Plant", "category": "B2B Processor", "district": "Mathura", "lat": 27.4924, "lon": 77.6737, "capacity_mt": 2200, "status": "Buying", "chamber_ref": None, "phone": "+91 98377 65432", "notes": "Direct farmgate pickup for Divert-Starch & oversized tubers."},
    {"loc_id": "PR-KAN", "name": "Awadh Chips Co.", "category": "B2B Processor", "district": "Kannauj", "lat": 27.0514, "lon": 79.9137, "capacity_mt": 3000, "status": "Buying", "chamber_ref": None, "phone": "+91 98378 90876", "notes": "Premium contract buyer for Kufri Chipsona-1 (>85 quality, low sugar)."},
]

DEFAULT_CONTENT_SEED = [
    ("How does Q10 biological shelf-life differ from a normal thermometer?", "AI & Data", "FAQ", "published", "A single temperature snapshot misses cumulative respiration stress, humidity vapor-pressure deficit (VPD), and low-temperature sweetening. SheetSetu models Arrhenius/Q10 thermal dose across each potato variety."),
    ("Do farmers need to download any mobile app?", "Operations", "FAQ", "published", "No. Only cold-storage operators use the web workspace. Farmers receive clear Hindi WhatsApp & voice-note advisories with exact ₹/kg net math."),
    ("How does Conformalized Quantile Regression protect downside risk?", "AI & Data", "FAQ", "published", "Using a strict 3-way chronological split (Train → Calibration → 180d future holdout), CQR calibrates P10/P50/P90 price bands so 80% coverage holds out-of-sample (verified 82.6–98.6%)."),
    ("Are expensive rack cameras required to adopt SheetSetu?", "Operations", "FAQ", "published", "No. Workers snap a single smartphone photo of a sample crate. OpenCV HSV/LAB segmentation detects greening, soft rot, sprouting, and tuber uniformity with zero hardware retrofit."),
    ("How is the admin portal secured?", "Security", "FAQ", "published", "Every /api/admin/* endpoint enforces server-side RBAC (HTTP 401/403). Passwords use PBKDF2-HMAC-SHA256 (310k iterations) with opaque CSPRNG tokens stored in SQLite."),
    ("Agra Summer Outage Advisory (44°C Peak)", "Alerts", "Article", "published", "During May–June UPPCL feeder outages exceeding 6 hours, legacy uninsulated chambers (CH-03, CH-06) cross biological stress limits up to 3x faster than deep-hold bays."),
    ("Chipsona-1 Low-Temperature Sweetening Bulletin", "Agronomy", "Article", "published", "Holding processing-grade Kufri Chipsona-1 below 6.5°C triggers irreversible reducing-sugar buildup, downgrading frying quality from Processing-A to Table-B."),
]


def get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, timeout=15.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA busy_timeout=15000")
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    return conn


@contextmanager
def db_conn() -> Iterator[sqlite3.Connection]:
    conn = get_conn()
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def _ensure_column(cur: sqlite3.Cursor, table: str, column: str, definition: str) -> None:
    cols = [r["name"] for r in cur.execute(f"PRAGMA table_info({table})").fetchall()]
    if column not in cols:
        cur.execute(f"ALTER TABLE {table} ADD COLUMN {column} {definition}")


def _create_tables(cur: sqlite3.Cursor) -> None:
    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS chambers (
            chamber_id TEXT PRIMARY KEY, name TEXT NOT NULL, zone TEXT NOT NULL,
            capacity_mt REAL NOT NULL, target_temp_c REAL NOT NULL, base_temp_c REAL NOT NULL,
            base_rh_pct REAL NOT NULL, base_co2_ppm REAL NOT NULL,
            door_events_day INTEGER NOT NULL, insulation_factor REAL NOT NULL
        )
        """
    )
    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS lots (
            lot_id TEXT PRIMARY KEY, chamber_id TEXT NOT NULL, slot_row INTEGER NOT NULL, slot_col INTEGER NOT NULL,
            farmer_name TEXT NOT NULL, farmer_phone TEXT NOT NULL, block TEXT NOT NULL, variety TEXT NOT NULL,
            qty_qtl REAL NOT NULL, bags_50kg INTEGER NOT NULL, days_stored REAL NOT NULL, curing_days REAL NOT NULL,
            outage_hours_cum REAL NOT NULL, quality_score REAL NOT NULL, grade TEXT NOT NULL, last_scan_note TEXT,
            FOREIGN KEY (chamber_id) REFERENCES chambers (chamber_id)
        )
        """
    )
    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS users (
            user_id TEXT PRIMARY KEY, full_name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'USER', status TEXT NOT NULL DEFAULT 'active',
            sheetgrah_name TEXT NOT NULL DEFAULT 'Khandoli Agro Cold Storage', district TEXT NOT NULL DEFAULT 'Agra',
            phone TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL
        )
        """
    )
    # Schema migration for pre-V2 DBs
    _ensure_column(cur, "users", "status", "TEXT NOT NULL DEFAULT 'active'")

    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS sessions (
            token TEXT PRIMARY KEY, user_id TEXT NOT NULL, created_at TEXT NOT NULL, expires_at TEXT NOT NULL,
            FOREIGN KEY (user_id) REFERENCES users (user_id)
        )
        """
    )
    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS user_preferences (
            user_id TEXT PRIMARY KEY, theme TEXT NOT NULL DEFAULT 'dark', default_mandi TEXT NOT NULL DEFAULT 'Kanpur',
            risk_aversion REAL NOT NULL DEFAULT 0.35, alert_ari_threshold REAL NOT NULL DEFAULT 70.0,
            whatsapp_auto_draft INTEGER NOT NULL DEFAULT 1, email_digest INTEGER NOT NULL DEFAULT 1, updated_at TEXT NOT NULL
        )
        """
    )
    cur.execute("CREATE TABLE IF NOT EXISTS bookmarks (user_id TEXT NOT NULL, lot_id TEXT NOT NULL, created_at TEXT NOT NULL, PRIMARY KEY (user_id, lot_id))")
    cur.execute("CREATE TABLE IF NOT EXISTS recent_views (user_id TEXT NOT NULL, lot_id TEXT NOT NULL, viewed_at TEXT NOT NULL, PRIMARY KEY (user_id, lot_id))")
    cur.execute("CREATE TABLE IF NOT EXISTS notifications (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL DEFAULT 'global', severity TEXT NOT NULL, title TEXT NOT NULL, message TEXT NOT NULL, lot_id TEXT, is_read INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)")
    cur.execute("CREATE TABLE IF NOT EXISTS dispatch_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, lot_id TEXT NOT NULL, action TEXT NOT NULL, channel TEXT NOT NULL, qty_qtl REAL NOT NULL, expected_net_qtl REAL NOT NULL, saved_inr REAL NOT NULL, status TEXT NOT NULL DEFAULT 'Approved', created_at TEXT NOT NULL)")
    cur.execute("CREATE TABLE IF NOT EXISTS contact_inquiries (id INTEGER PRIMARY KEY AUTOINCREMENT, ref_code TEXT UNIQUE NOT NULL, full_name TEXT NOT NULL, email TEXT NOT NULL, phone TEXT NOT NULL, sheetgrah_name TEXT NOT NULL, district TEXT NOT NULL, capacity_mt REAL NOT NULL, message TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'new', created_at TEXT NOT NULL)")
    _ensure_column(cur, "contact_inquiries", "status", "TEXT NOT NULL DEFAULT 'new'")

    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS cms_content (
            id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, category TEXT NOT NULL,
            kind TEXT NOT NULL DEFAULT 'FAQ', status TEXT NOT NULL DEFAULT 'published',
            body TEXT NOT NULL, author_email TEXT NOT NULL DEFAULT 'system', updated_at TEXT NOT NULL
        )
        """
    )
    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS audit_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT, actor_id TEXT NOT NULL, actor_email TEXT NOT NULL,
            action TEXT NOT NULL, target_type TEXT NOT NULL, target_id TEXT NOT NULL,
            details TEXT NOT NULL, created_at TEXT NOT NULL
        )
        """
    )
    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS system_settings (
            key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL
        )
        """
    )
    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS map_locations (
            loc_id TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL,
            district TEXT NOT NULL, lat REAL NOT NULL, lon REAL NOT NULL,
            capacity_mt REAL NOT NULL, status TEXT NOT NULL, chamber_ref TEXT,
            phone TEXT NOT NULL, notes TEXT NOT NULL
        )
        """
    )
    _ensure_v4_tables(cur)


def _seed_v2_data(cur: sqlite3.Cursor) -> None:
    now = utc_now_iso()

    # 1. Seed standard USER demo account (explicitly role='USER')
    demo_row = cur.execute("SELECT user_id FROM users WHERE email = ?", (DEMO_USER_EMAIL,)).fetchone()
    if not demo_row:
        uid = "demo-operator"
        cur.execute(
            """
            INSERT INTO users (user_id, full_name, email, password_hash, role, status, sheetgrah_name, district, phone, created_at)
            VALUES (?, ?, ?, ?, 'USER', 'active', ?, ?, ?, ?)
            """,
            (uid, "Arjun Sharma", DEMO_USER_EMAIL, hash_password(DEMO_USER_PASSWORD), "Khandoli Agro Cold Storage", "Agra", "+91 98370 11224", now),
        )
        cur.execute(
            "INSERT OR IGNORE INTO user_preferences (user_id, theme, default_mandi, risk_aversion, alert_ari_threshold, whatsapp_auto_draft, email_digest, updated_at) VALUES (?, 'dark', 'Kanpur', 0.35, 70.0, 1, 1, ?)",
            (uid, now),
        )
        for lid in ("LOT-453", "LOT-421"):
            cur.execute("INSERT OR IGNORE INTO bookmarks (user_id, lot_id, created_at) VALUES (?, ?, ?)", (uid, lid, now))
    else:
        # Migrate legacy role name cleanly to USER
        cur.execute("UPDATE users SET role = 'USER' WHERE user_id = ? AND role NOT IN ('USER', 'ADMIN')", (demo_row["user_id"],))

    # 2. Seed additional realistic UP users so Admin User Management looks genuine
    extra_users = [
        ("usr-priya", "Priya Verma", "priya.verma@farrukhabadcold.in", "Fatehabad Cold Chain", "Farrukhabad", "+91 98371 22019", "active"),
        ("usr-vikram", "Vikram Singh", "vikram.singh@kanpuragri.in", "Chakarpur Agri Hub", "Kanpur", "+91 98372 44012", "active"),
        ("usr-neha", "Neha Gupta", "neha.gupta@brajstorage.in", "Braj Kisan Sheetgrah", "Agra", "+91 98373 55801", "suspended"),
        ("usr-rohit", "Rohit Yadav", "rohit.yadav@kannaujfoods.in", "Kannauj Freeze Co.", "Kannauj", "+91 98374 71209", "active"),
    ]
    for uid, name, email, sg, dist, phone, st in extra_users:
        if not cur.execute("SELECT 1 FROM users WHERE user_id = ?", (uid,)).fetchone():
            cur.execute(
                """
                INSERT INTO users (user_id, full_name, email, password_hash, role, status, sheetgrah_name, district, phone, created_at)
                VALUES (?, ?, ?, ?, 'USER', ?, ?, ?, ?, ?)
                """,
                (uid, name, email, hash_password(secrets.token_urlsafe(16)), st, sg, dist, phone, now),
            )

    # 3. Securely bootstrap initial ADMIN account (NO hardcoded password in source or frontend!)
    admin_exists = cur.execute("SELECT user_id FROM users WHERE role = 'ADMIN'").fetchone()
    if not admin_exists:
        admin_email = os.environ.get("SHEETSETU_ADMIN_EMAIL", "admin@sheetsetu.in").strip().lower()
        env_pw = os.environ.get("SHEETSETU_ADMIN_PASSWORD")
        generated = False
        if env_pw and len(env_pw) >= 8:
            admin_pw = env_pw
        else:
            admin_pw = secrets.token_urlsafe(14)
            generated = True
        aid = "admin-root"
        cur.execute(
            """
            INSERT OR IGNORE INTO users (user_id, full_name, email, password_hash, role, status, sheetgrah_name, district, phone, created_at)
            VALUES (?, 'Platform Administrator', ?, ?, 'ADMIN', 'active', 'SheetSetu Command HQ', 'Lucknow', '+91 522 4001000', ?)
            """,
            (aid, admin_email, hash_password(admin_pw), now),
        )
        cur.execute(
            "INSERT OR IGNORE INTO user_preferences (user_id, theme, default_mandi, risk_aversion, alert_ari_threshold, whatsapp_auto_draft, email_digest, updated_at) VALUES (?, 'dark', 'Kanpur', 0.35, 70.0, 1, 1, ?)",
            (aid, now),
        )
        if generated:
            ADMIN_BOOTSTRAP_FILE.write_text(
                f"SheetSetu Local Admin Bootstrap (gitignored)\nEmail: {admin_email}\nPassword: {admin_pw}\nGenerated: {now}\n",
                encoding="utf-8",
            )
        cur.execute(
            "INSERT INTO audit_logs (actor_id, actor_email, action, target_type, target_id, details, created_at) VALUES (?, ?, 'admin.bootstrap', 'user', ?, 'Initial ADMIN provisioned securely via env/CSPRNG bootstrap', ?)",
            (aid, admin_email, aid, now),
        )

    # 4. CMS content seed
    if cur.execute("SELECT COUNT(*) FROM cms_content").fetchone()[0] == 0:
        for title, cat, kind, st, body in DEFAULT_CONTENT_SEED:
            cur.execute(
                "INSERT INTO cms_content (title, category, kind, status, body, author_email, updated_at) VALUES (?, ?, ?, ?, ?, 'admin@sheetsetu.in', ?)",
                (title, cat, kind, st, body, now),
            )

    # 5. Map locations seed
    if cur.execute("SELECT COUNT(*) FROM map_locations").fetchone()[0] == 0:
        for loc in MAP_LOCATIONS_SEED:
            cur.execute(
                "INSERT INTO map_locations (loc_id, name, category, district, lat, lon, capacity_mt, status, chamber_ref, phone, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (loc["loc_id"], loc["name"], loc["category"], loc["district"], loc["lat"], loc["lon"], loc["capacity_mt"], loc["status"], loc["chamber_ref"], loc["phone"], loc["notes"]),
            )

    # 6. System settings seed
    defaults = {
        "maintenance_mode": "false",
        "allow_public_signup": "true",
        "default_risk_aversion": "0.35",
        "telemetry_interval_sec": "2.5",
        "data_feed_mode": "calibrated_local_snapshot",
    }
    for k, v in defaults.items():
        cur.execute("INSERT OR IGNORE INTO system_settings (key, value, updated_at) VALUES (?, ?, ?)", (k, v, now))

    # 7. Notifications seed
    if cur.execute("SELECT COUNT(*) FROM notifications").fetchone()[0] == 0:
        cur.executemany(
            "INSERT INTO notifications (user_id, severity, title, message, lot_id, is_read, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
            [
                ("global", "critical", "Chamber CH-06 High Abandonment Risk", "Legacy Old Wing shows CO₂ > 2,300 ppm and critical lots nearing break-even.", "LOT-453", 0, now),
                ("global", "warning", "Cold-Sweetening Drift in CH-05", "Chipsona-1 lots below 6.5°C floor — reducing-sugar risk rising.", "LOT-441", 0, now),
                ("global", "info", "CQR Quantile Forecaster Calibrated", "80% interval coverage verified at 82.6–98.6% across 6 UP/hub mandis.", None, 1, now),
            ],
        )


def init_db(force_reseed: bool = False) -> None:
    conn = get_conn()
    cur = conn.cursor()
    _create_tables(cur)

    existing = cur.execute("SELECT COUNT(*) FROM chambers").fetchone()[0]
    if force_reseed or existing == 0:
        cur.execute("DELETE FROM lots")
        cur.execute("DELETE FROM chambers")
        for ch in CHAMBER_SEED:
            cur.execute(
                "INSERT INTO chambers (chamber_id, name, zone, capacity_mt, target_temp_c, base_temp_c, base_rh_pct, base_co2_ppm, door_events_day, insulation_factor) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (ch["chamber_id"], ch["name"], ch["zone"], ch["capacity_mt"], ch["target_temp_c"], ch["base_temp_c"], ch["base_rh_pct"], ch["base_co2_ppm"], ch["door_events_day"], ch["insulation_factor"]),
            )
        rng = np.random.default_rng(2026)
        lot_num = 401
        for ch in CHAMBER_SEED:
            for idx in range(10):
                row, col = idx // 5, idx % 5
                variety = (
                    "Kufri Chipsona-1" if ch["zone"] == "Processing" and rng.random() < 0.8
                    else "Kufri Jyoti" if ch["zone"] == "Dual-Purpose" and rng.random() < 0.7
                    else "Kufri Bahar" if ch["zone"] == "Table" and rng.random() < 0.82
                    else "Kufri Jyoti"
                )
                bags = int(rng.integers(180, 620))
                qty_qtl = round(bags * 0.5, 1)
                if ch["chamber_id"] in ("CH-03", "CH-06"):
                    days_stored = round(float(rng.uniform(135, 208)), 1)
                    outage_cum = round(float(rng.uniform(4.5, 11.5)), 1)
                    quality = round(float(rng.uniform(54, 82)), 1)
                elif ch["chamber_id"] == "CH-05":
                    days_stored = round(float(rng.uniform(110, 185)), 1)
                    outage_cum = round(float(rng.uniform(2.5, 7.2)), 1)
                    quality = round(float(rng.uniform(66, 90)), 1)
                else:
                    days_stored = round(float(rng.uniform(55, 145)), 1)
                    outage_cum = round(float(rng.uniform(0.5, 3.8)), 1)
                    quality = round(float(rng.uniform(76, 95)), 1)
                grade = "Processing-A" if quality >= 85 else "Table-A" if quality >= 70 else "Table-B" if quality >= 50 else "Divert-Starch"
                cur.execute(
                    "INSERT INTO lots (lot_id, chamber_id, slot_row, slot_col, farmer_name, farmer_phone, block, variety, qty_qtl, bags_50kg, days_stored, curing_days, outage_hours_cum, quality_score, grade, last_scan_note) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    (
                        f"LOT-{lot_num}", ch["chamber_id"], row, col,
                        FARMER_NAMES[(lot_num + idx) % len(FARMER_NAMES)],
                        f"+91 98{int(rng.integers(10000000, 99999999))}",
                        AGRA_BLOCKS[(lot_num + idx * 3) % len(AGRA_BLOCKS)],
                        variety, qty_qtl, bags, days_stored, round(float(rng.uniform(6, 16)), 1),
                        outage_cum, quality, grade, "Intake baseline check",
                    ),
                )
                lot_num += 1

    _seed_v2_data(cur)
    conn.commit()
    conn.close()


# ---------- Core Twin ----------
def fetch_chambers() -> List[Dict[str, Any]]:
    conn = get_conn()
    rows = conn.execute("SELECT * FROM chambers ORDER BY chamber_id").fetchall()
    conn.close()
    return [dict(r) for r in rows]


def fetch_lots() -> List[Dict[str, Any]]:
    conn = get_conn()
    rows = conn.execute("SELECT * FROM lots ORDER BY chamber_id, slot_row, slot_col").fetchall()
    conn.close()
    return [dict(r) for r in rows]


def update_lot_quality(lot_id: str, quality_score: float, grade: str, note: str) -> Optional[Dict[str, Any]]:
    conn = get_conn()
    conn.execute("UPDATE lots SET quality_score = ?, grade = ?, last_scan_note = ? WHERE lot_id = ?", (round(quality_score, 1), grade, note, lot_id))
    conn.commit()
    row = conn.execute("SELECT * FROM lots WHERE lot_id = ?", (lot_id,)).fetchone()
    conn.close()
    return dict(row) if row else None


def list_map_locations(category: Optional[str] = None) -> List[Dict[str, Any]]:
    conn = get_conn()
    if category and category != "ALL":
        rows = conn.execute("SELECT * FROM map_locations WHERE category = ? ORDER BY name", (category,)).fetchall()
    else:
        rows = conn.execute("SELECT * FROM map_locations ORDER BY category, name").fetchall()
    conn.close()
    return [dict(r) for r in rows]


# ---------- Auth & Users ----------
def sanitize_user(row: sqlite3.Row | Dict[str, Any]) -> Dict[str, Any]:
    d = dict(row)
    d.pop("password_hash", None)
    return d


def get_user_by_email(email: str) -> Optional[Dict[str, Any]]:
    conn = get_conn()
    row = conn.execute("SELECT * FROM users WHERE lower(email) = lower(?)", (email.strip(),)).fetchone()
    conn.close()
    return dict(row) if row else None


def create_user(full_name: str, email: str, password: str, sheetgrah_name: str, district: str, phone: str = "") -> Dict[str, Any]:
    conn = get_conn()
    now = utc_now_iso()
    uid = f"usr-{secrets.token_hex(6)}"
    # Server strictly assigns USER role on public signup — never trusts client!
    conn.execute(
        "INSERT INTO users (user_id, full_name, email, password_hash, role, status, sheetgrah_name, district, phone, created_at) VALUES (?, ?, ?, ?, 'USER', 'active', ?, ?, ?, ?)",
        (uid, full_name.strip(), email.strip().lower(), hash_password(password), sheetgrah_name.strip(), district.strip(), phone.strip(), now),
    )
    conn.execute(
        "INSERT INTO user_preferences (user_id, theme, default_mandi, risk_aversion, alert_ari_threshold, whatsapp_auto_draft, email_digest, updated_at) VALUES (?, 'dark', 'Kanpur', 0.35, 70.0, 1, 1, ?)",
        (uid, now),
    )
    conn.commit()
    row = conn.execute("SELECT * FROM users WHERE user_id = ?", (uid,)).fetchone()
    conn.close()
    return sanitize_user(row)


def list_all_users() -> List[Dict[str, Any]]:
    conn = get_conn()
    rows = conn.execute("SELECT * FROM users ORDER BY created_at DESC").fetchall()
    conn.close()
    return [sanitize_user(r) for r in rows]


def admin_update_user(user_id: str, role: Optional[str] = None, status: Optional[str] = None) -> Optional[Dict[str, Any]]:
    conn = get_conn()
    if role in ("USER", "ADMIN"):
        conn.execute("UPDATE users SET role = ? WHERE user_id = ?", (role, user_id))
    if status in ("active", "suspended"):
        conn.execute("UPDATE users SET status = ? WHERE user_id = ?", (status, user_id))
        if status == "suspended":
            conn.execute("DELETE FROM sessions WHERE user_id = ?", (user_id,))
    conn.commit()
    row = conn.execute("SELECT * FROM users WHERE user_id = ?", (user_id,)).fetchone()
    conn.close()
    return sanitize_user(row) if row else None


def update_user_profile(user_id: str, full_name: str, sheetgrah_name: str, district: str, phone: str) -> Optional[Dict[str, Any]]:
    conn = get_conn()
    conn.execute(
        "UPDATE users SET full_name = ?, sheetgrah_name = ?, district = ?, phone = ? WHERE user_id = ?",
        (full_name.strip(), sheetgrah_name.strip(), district.strip(), phone.strip(), user_id),
    )
    conn.commit()
    row = conn.execute("SELECT * FROM users WHERE user_id = ?", (user_id,)).fetchone()
    conn.close()
    return sanitize_user(row) if row else None


def create_session(user_id: str) -> str:
    token, expires = generate_session_token()
    conn = get_conn()
    conn.execute("INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)", (token, user_id, utc_now_iso(), expires))
    conn.commit()
    conn.close()
    return token


def delete_session(token: str) -> None:
    conn = get_conn()
    conn.execute("DELETE FROM sessions WHERE token = ?", (token,))
    conn.commit()
    conn.close()


def get_user_by_token(token: Optional[str]) -> Optional[Dict[str, Any]]:
    if not token:
        return None
    conn = get_conn()
    row = conn.execute(
        "SELECT u.*, s.expires_at FROM sessions s JOIN users u ON u.user_id = s.user_id WHERE s.token = ?",
        (token,),
    ).fetchone()
    if not row:
        conn.close()
        return None
    if is_expired(row["expires_at"]) or row["status"] != "active":
        conn.execute("DELETE FROM sessions WHERE token = ?", (token,))
        conn.commit()
        conn.close()
        return None
    conn.close()
    d = sanitize_user(row)
    d.pop("expires_at", None)
    return d


# ---------- Preferences, Bookmarks, Recents, Notifications, Dispatch, Contact ----------
def get_preferences(user_id: str) -> Dict[str, Any]:
    conn = get_conn()
    row = conn.execute("SELECT * FROM user_preferences WHERE user_id = ?", (user_id,)).fetchone()
    if not row:
        now = utc_now_iso()
        conn.execute(
            "INSERT INTO user_preferences (user_id, theme, default_mandi, risk_aversion, alert_ari_threshold, whatsapp_auto_draft, email_digest, updated_at) VALUES (?, 'dark', 'Kanpur', 0.35, 70.0, 1, 1, ?)",
            (user_id, now),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM user_preferences WHERE user_id = ?", (user_id,)).fetchone()
    conn.close()
    d = dict(row)
    d["whatsapp_auto_draft"] = bool(d["whatsapp_auto_draft"])
    d["email_digest"] = bool(d["email_digest"])
    return d


def update_preferences(user_id: str, theme: str, default_mandi: str, risk_aversion: float, alert_ari_threshold: float, whatsapp_auto_draft: bool, email_digest: bool) -> Dict[str, Any]:
    conn = get_conn()
    now = utc_now_iso()
    conn.execute(
        """
        INSERT INTO user_preferences (user_id, theme, default_mandi, risk_aversion, alert_ari_threshold, whatsapp_auto_draft, email_digest, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(user_id) DO UPDATE SET
            theme = excluded.theme, default_mandi = excluded.default_mandi,
            risk_aversion = excluded.risk_aversion, alert_ari_threshold = excluded.alert_ari_threshold,
            whatsapp_auto_draft = excluded.whatsapp_auto_draft, email_digest = excluded.email_digest, updated_at = excluded.updated_at
        """,
        (user_id, theme, default_mandi, risk_aversion, alert_ari_threshold, int(whatsapp_auto_draft), int(email_digest), now),
    )
    conn.commit()
    conn.close()
    return get_preferences(user_id)


def list_bookmarks(user_id: str) -> List[str]:
    conn = get_conn()
    rows = conn.execute("SELECT lot_id FROM bookmarks WHERE user_id = ? ORDER BY created_at DESC", (user_id,)).fetchall()
    conn.close()
    return [r["lot_id"] for r in rows]


def toggle_bookmark(user_id: str, lot_id: str) -> Dict[str, Any]:
    conn = get_conn()
    exists = conn.execute("SELECT 1 FROM bookmarks WHERE user_id = ? AND lot_id = ?", (user_id, lot_id)).fetchone()
    if exists:
        conn.execute("DELETE FROM bookmarks WHERE user_id = ? AND lot_id = ?", (user_id, lot_id))
        saved = False
    else:
        conn.execute("INSERT INTO bookmarks (user_id, lot_id, created_at) VALUES (?, ?, ?)", (user_id, lot_id, utc_now_iso()))
        saved = True
    conn.commit()
    rows = conn.execute("SELECT lot_id FROM bookmarks WHERE user_id = ? ORDER BY created_at DESC", (user_id,)).fetchall()
    conn.close()
    return {"lot_id": lot_id, "saved": saved, "bookmarks": [r["lot_id"] for r in rows]}


def record_recent_view(user_id: str, lot_id: str) -> List[Dict[str, str]]:
    conn = get_conn()
    conn.execute(
        "INSERT INTO recent_views (user_id, lot_id, viewed_at) VALUES (?, ?, ?) ON CONFLICT(user_id, lot_id) DO UPDATE SET viewed_at = excluded.viewed_at",
        (user_id, lot_id, utc_now_iso()),
    )
    conn.commit()
    rows = conn.execute("SELECT lot_id, viewed_at FROM recent_views WHERE user_id = ? ORDER BY viewed_at DESC LIMIT 12", (user_id,)).fetchall()
    conn.close()
    return [dict(r) for r in rows]


def list_recent_views(user_id: str) -> List[Dict[str, str]]:
    conn = get_conn()
    rows = conn.execute("SELECT lot_id, viewed_at FROM recent_views WHERE user_id = ? ORDER BY viewed_at DESC LIMIT 12", (user_id,)).fetchall()
    conn.close()
    return [dict(r) for r in rows]


def add_notification(severity: str, title: str, message: str, lot_id: Optional[str] = None, user_id: str = "global") -> None:
    conn = get_conn()
    conn.execute("INSERT INTO notifications (user_id, severity, title, message, lot_id, is_read, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)", (user_id, severity, title, message, lot_id, utc_now_iso()))
    conn.commit()
    conn.close()


def list_notifications(user_id: str = "global") -> List[Dict[str, Any]]:
    conn = get_conn()
    rows = conn.execute("SELECT * FROM notifications WHERE user_id IN ('global', ?) ORDER BY id DESC LIMIT 35", (user_id,)).fetchall()
    conn.close()
    return [{**dict(r), "is_read": bool(r["is_read"])} for r in rows]


def mark_notifications_read(notif_id: Optional[int] = None, user_id: str = "demo-operator") -> None:
    with db_conn() as conn:
        if notif_id is not None:
            conn.execute(
                "UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id IN ('global', ?)",
                (notif_id, user_id),
            )
        else:
            conn.execute(
                "UPDATE notifications SET is_read = 1 WHERE user_id IN ('global', ?)",
                (user_id,),
            )


def add_dispatch_log(user_id: str, lot_id: str, action: str, channel: str, qty_qtl: float, expected_net_qtl: float, saved_inr: float) -> Dict[str, Any]:
    conn = get_conn()
    cur = conn.cursor()
    cur.execute(
        "INSERT INTO dispatch_logs (user_id, lot_id, action, channel, qty_qtl, expected_net_qtl, saved_inr, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'Approved', ?)",
        (user_id, lot_id, action, channel, qty_qtl, expected_net_qtl, saved_inr, utc_now_iso()),
    )
    conn.commit()
    row = conn.execute("SELECT * FROM dispatch_logs WHERE id = ?", (cur.lastrowid,)).fetchone()
    conn.close()
    return dict(row)


def list_dispatch_logs() -> List[Dict[str, Any]]:
    conn = get_conn()
    rows = conn.execute("SELECT * FROM dispatch_logs ORDER BY id DESC LIMIT 40").fetchall()
    conn.close()
    return [dict(r) for r in rows]


def create_contact_inquiry(full_name: str, email: str, phone: str, sheetgrah_name: str, district: str, capacity_mt: float, message: str) -> Dict[str, Any]:
    conn = get_conn()
    ref = f"SS-{secrets.token_hex(3).upper()}"
    now = utc_now_iso()
    conn.execute(
        "INSERT INTO contact_inquiries (ref_code, full_name, email, phone, sheetgrah_name, district, capacity_mt, message, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'new', ?)",
        (ref, full_name.strip(), email.strip(), phone.strip(), sheetgrah_name.strip(), district.strip(), capacity_mt, message.strip(), now),
    )
    conn.commit()
    conn.close()
    return {"ref_code": ref, "created_at": now, "status": "received"}


def list_inquiries() -> List[Dict[str, Any]]:
    conn = get_conn()
    rows = conn.execute("SELECT * FROM contact_inquiries ORDER BY id DESC LIMIT 50").fetchall()
    conn.close()
    return [dict(r) for r in rows]


def update_inquiry_status(inq_id: int, status: str) -> bool:
    with db_conn() as conn:
        cur = conn.execute("UPDATE contact_inquiries SET status = ? WHERE id = ?", (status, inq_id))
        return cur.rowcount > 0


# ---------- CMS Content ----------
def list_cms_content(only_published: bool = False, kind: Optional[str] = None) -> List[Dict[str, Any]]:
    conn = get_conn()
    sql = "SELECT * FROM cms_content WHERE 1=1"
    params: list[Any] = []
    if only_published:
        sql += " AND status = 'published'"
    if kind:
        sql += " AND kind = ?"
        params.append(kind)
    sql += " ORDER BY id DESC"
    rows = conn.execute(sql, params).fetchall()
    conn.close()
    return [dict(r) for r in rows]


def create_cms_item(title: str, category: str, kind: str, status: str, body: str, author_email: str) -> Dict[str, Any]:
    conn = get_conn()
    cur = conn.cursor()
    cur.execute(
        "INSERT INTO cms_content (title, category, kind, status, body, author_email, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        (title.strip(), category.strip(), kind, status, body.strip(), author_email, utc_now_iso()),
    )
    conn.commit()
    row = conn.execute("SELECT * FROM cms_content WHERE id = ?", (cur.lastrowid,)).fetchone()
    conn.close()
    return dict(row)


def update_cms_item(item_id: int, title: str, category: str, kind: str, status: str, body: str) -> Optional[Dict[str, Any]]:
    conn = get_conn()
    conn.execute(
        "UPDATE cms_content SET title = ?, category = ?, kind = ?, status = ?, body = ?, updated_at = ? WHERE id = ?",
        (title.strip(), category.strip(), kind, status, body.strip(), utc_now_iso(), item_id),
    )
    conn.commit()
    row = conn.execute("SELECT * FROM cms_content WHERE id = ?", (item_id,)).fetchone()
    conn.close()
    return dict(row) if row else None


def delete_cms_item(item_id: int) -> bool:
    conn = get_conn()
    cur = conn.execute("DELETE FROM cms_content WHERE id = ?", (item_id,))
    conn.commit()
    conn.close()
    return cur.rowcount > 0


# ---------- Audit Logs & System Settings ----------
def log_audit(actor_id: str, actor_email: str, action: str, target_type: str, target_id: str, details: str) -> None:
    conn = get_conn()
    conn.execute(
        "INSERT INTO audit_logs (actor_id, actor_email, action, target_type, target_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        (actor_id, actor_email, action, target_type, target_id, details, utc_now_iso()),
    )
    conn.commit()
    conn.close()


def list_audit_logs() -> List[Dict[str, Any]]:
    conn = get_conn()
    rows = conn.execute("SELECT * FROM audit_logs ORDER BY id DESC LIMIT 100").fetchall()
    conn.close()
    return [dict(r) for r in rows]


def get_system_settings() -> Dict[str, str]:
    conn = get_conn()
    rows = conn.execute("SELECT key, value FROM system_settings").fetchall()
    conn.close()
    return {r["key"]: r["value"] for r in rows}


def update_system_settings(updates: Dict[str, str]) -> Dict[str, str]:
    conn = get_conn()
    now = utc_now_iso()
    for k, v in updates.items():
        conn.execute(
            "INSERT INTO system_settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
            (k, str(v), now),
        )
    conn.commit()
    conn.close()
    return get_system_settings()


def get_db_counts() -> Dict[str, int]:
    tables = [
        "users", "sessions", "chambers", "lots", "bookmarks",
        "notifications", "dispatch_logs", "contact_inquiries",
        "cms_content", "audit_logs", "map_locations", "b2b_orders",
    ]
    with db_conn() as conn:
        return {t: int(conn.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0]) for t in tables}


# ---------- V4: Live Lot Intake, Emergency Chamber Re-Allocation & B2B Orders ----------
def _ensure_v4_tables(cur: sqlite3.Cursor) -> None:
    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS b2b_orders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            po_code TEXT UNIQUE NOT NULL,
            lot_id TEXT NOT NULL,
            buyer_name TEXT NOT NULL,
            buyer_district TEXT NOT NULL,
            qty_qtl REAL NOT NULL,
            price_qtl REAL NOT NULL,
            total_value_inr REAL NOT NULL,
            reason TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'Matched',
            created_at TEXT NOT NULL
        )
        """
    )


def create_new_lot(
    chamber_id: str,
    farmer_name: str,
    farmer_phone: str,
    block: str,
    variety: str,
    bags_50kg: int,
    days_stored: float,
    curing_days: float,
    quality_score: float,
) -> Dict[str, Any]:
    with db_conn() as conn:
        conn.execute("BEGIN IMMEDIATE")
        cur = conn.cursor()
        _ensure_v4_tables(cur)
        ids = [
            int(r["lot_id"].split("-")[1])
            for r in cur.execute("SELECT lot_id FROM lots").fetchall()
            if "-" in r["lot_id"] and r["lot_id"].split("-")[1].isdigit()
        ]
        next_num = (max(ids) + 1) if ids else 500
        lot_id = f"LOT-{next_num}"
        existing_in_ch = cur.execute("SELECT COUNT(*) FROM lots WHERE chamber_id = ?", (chamber_id,)).fetchone()[0]
        row_idx = existing_in_ch // 5
        col_idx = existing_in_ch % 5
        qty_qtl = round(bags_50kg * 0.5, 1)
        grade = "Processing-A" if quality_score >= 85 else "Table-A" if quality_score >= 70 else "Table-B" if quality_score >= 50 else "Divert-Starch"

        cur.execute(
            """
            INSERT INTO lots (lot_id, chamber_id, slot_row, slot_col, farmer_name, farmer_phone, block, variety, qty_qtl, bags_50kg, days_stored, curing_days, outage_hours_cum, quality_score, grade, last_scan_note)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0.0, ?, ?, 'Live intake entry')
            """,
            (lot_id, chamber_id, row_idx, col_idx, farmer_name.strip(), farmer_phone.strip(), block.strip(), variety, qty_qtl, int(bags_50kg), round(days_stored, 1), round(curing_days, 1), round(quality_score, 1), grade),
        )
        row = cur.execute("SELECT * FROM lots WHERE lot_id = ?", (lot_id,)).fetchone()
        return dict(row)


def move_lot_to_chamber(lot_id: str, target_chamber_id: str) -> Optional[Dict[str, Any]]:
    with db_conn() as conn:
        cur = conn.cursor()
        exists_lot = cur.execute("SELECT * FROM lots WHERE lot_id = ?", (lot_id,)).fetchone()
        exists_ch = cur.execute("SELECT chamber_id FROM chambers WHERE chamber_id = ?", (target_chamber_id,)).fetchone()
        if not exists_lot or not exists_ch:
            return None
        count = cur.execute("SELECT COUNT(*) FROM lots WHERE chamber_id = ?", (target_chamber_id,)).fetchone()[0]
        cur.execute(
            "UPDATE lots SET chamber_id = ?, slot_row = ?, slot_col = ?, last_scan_note = ? WHERE lot_id = ?",
            (target_chamber_id, count // 5, count % 5, f"Emergency FEFO transfer from {exists_lot['chamber_id']} -> {target_chamber_id}", lot_id),
        )
        row = cur.execute("SELECT * FROM lots WHERE lot_id = ?", (lot_id,)).fetchone()
        return dict(row)


def create_b2b_order(lot_id: str, buyer_name: str, buyer_district: str, qty_qtl: float, price_qtl: float, reason: str) -> Dict[str, Any]:
    with db_conn() as conn:
        cur = conn.cursor()
        _ensure_v4_tables(cur)
        po = f"PO-{secrets.token_hex(3).upper()}"
        total = round(qty_qtl * price_qtl, 0)
        cur.execute(
            """
            INSERT INTO b2b_orders (po_code, lot_id, buyer_name, buyer_district, qty_qtl, price_qtl, total_value_inr, reason, status, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Matched', ?)
            """,
            (po, lot_id, buyer_name, buyer_district, qty_qtl, price_qtl, total, reason, utc_now_iso()),
        )
        row = cur.execute("SELECT * FROM b2b_orders WHERE id = ?", (cur.lastrowid,)).fetchone()
        return dict(row)


def list_b2b_orders() -> List[Dict[str, Any]]:
    with db_conn() as conn:
        cur = conn.cursor()
        _ensure_v4_tables(cur)
        rows = cur.execute("SELECT * FROM b2b_orders ORDER BY id DESC LIMIT 40").fetchall()
        return [dict(r) for r in rows]

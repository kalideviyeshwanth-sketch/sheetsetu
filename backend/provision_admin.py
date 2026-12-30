"""
Secure Administrator Provisioning CLI
Usage:
  python -m backend.provision_admin --email admin@sheetsetu.in --name "System Admin"
Reads password from SHEETSETU_ADMIN_PASSWORD env var or interactive hidden prompt (getpass).
Never hardcodes passwords in frontend or source code.
"""

from __future__ import annotations

import argparse
import getpass
import os
import sys

from backend.auth import hash_password, utc_now_iso
from backend.db import get_conn, init_db, log_audit


def provision(email: str, full_name: str, password: str) -> None:
    init_db()
    conn = get_conn()
    email_norm = email.strip().lower()
    now = utc_now_iso()
    existing = conn.execute("SELECT user_id FROM users WHERE lower(email) = ?", (email_norm,)).fetchone()
    if existing:
        conn.execute(
            "UPDATE users SET role = 'ADMIN', status = 'active', password_hash = ?, full_name = ? WHERE user_id = ?",
            (hash_password(password), full_name.strip(), existing["user_id"]),
        )
        uid = existing["user_id"]
        action = "admin.updated"
    else:
        import secrets
        uid = f"adm-{secrets.token_hex(6)}"
        conn.execute(
            """
            INSERT INTO users (user_id, full_name, email, password_hash, role, status, sheetgrah_name, district, phone, created_at)
            VALUES (?, ?, ?, ?, 'ADMIN', 'active', 'SheetSetu Command HQ', 'Lucknow', '', ?)
            """,
            (uid, full_name.strip(), email_norm, hash_password(password), now),
        )
        conn.execute(
            """
            INSERT OR IGNORE INTO user_preferences (user_id, theme, default_mandi, risk_aversion, alert_ari_threshold, whatsapp_auto_draft, email_digest, updated_at)
            VALUES (?, 'dark', 'Kanpur', 0.35, 70.0, 1, 1, ?)
            """,
            (uid, now),
        )
        action = "admin.provisioned"
    conn.commit()
    conn.close()
    log_audit(uid, email_norm, action, "user", uid, f"Provisioned ADMIN account {email_norm} via CLI")
    print(f"[provision_admin] OK: {email_norm} ({action}, role=ADMIN)")


def main() -> None:
    parser = argparse.ArgumentParser(description="Provision a SheetSetu ADMIN account securely.")
    parser.add_argument("--email", required=True, help="Admin email address")
    parser.add_argument("--name", default="SheetSetu Admin", help="Admin display name")
    args = parser.parse_args()

    pw = os.environ.get("SHEETSETU_ADMIN_PASSWORD")
    if not pw:
        pw = getpass.getpass("Enter administrator password (min 8 chars): ")
    if len(pw) < 8:
        print("Error: Administrator password must be at least 8 characters.", file=sys.stderr)
        sys.exit(1)
    provision(args.email, args.name, pw)


if __name__ == "__main__":
    main()

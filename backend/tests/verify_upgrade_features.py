"""End-to-end API verification for Auth/RBAC, Bank Policy Shadow Mode, APK distribution, Same-Call ALLOW, and Tamil triage."""

import json
import os
import urllib.error
import urllib.request
import uuid

BASE = os.environ.get("WINCH_BASE_URL", "http://127.0.0.1:8080").rstrip("/")
RUN_ID = uuid.uuid4().hex[:6].upper()


def http_json(path: str, method: str = "GET", body=None, token: str = ""):
    """Perform JSON HTTP request and return (status_code, parsed_json_or_text)."""
    data = json.dumps(body).encode("utf-8") if body is not None else None
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(f"{BASE}{path}", data=data, method=method, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as err:
        raw = err.read().decode("utf-8", errors="replace")
        try:
            return err.code, json.loads(raw)
        except Exception:
            return err.code, raw


def main() -> None:
    # 1. Unauthenticated /auth/me -> 401
    code, _ = http_json("/api/v1/auth/me")
    assert code == 401, f"Expected 401, got {code}"
    print("1. PASS Unauthenticated /auth/me rejected (401)")

    # 2. Register + Login + /auth/me roundtrip
    reg_email = f"judge_{RUN_ID.lower()}@winch.test"
    code, reg_data = http_json(
        "/api/v1/auth/register",
        method="POST",
        body={
            "email": reg_email,
            "password": "TestPassword2026!",
            "full_name": "Judge Tester",
            "organization": "Buildathon Jury",
            "role": "DEMO_USER",
        },
    )
    assert code == 200 and reg_data.get("access_token"), f"Register failed: {code} {reg_data}"

    code, login_data = http_json(
        "/api/v1/auth/login",
        method="POST",
        body={"email": reg_email, "password": "TestPassword2026!"},
    )
    assert code == 200 and login_data["user"]["role"] == "DEMO_USER"
    print("2. PASS Registration + password login verified")

    # 3. Demo role logins (ANALYST, BANK_ADMIN, DEMO_USER) + RBAC check on /admin/policy
    tokens = {}
    for role in ("ANALYST", "BANK_ADMIN", "DEMO_USER"):
        c, d = http_json("/api/v1/auth/demo-login", method="POST", body={"role": role})
        assert c == 200 and d["user"]["role"] == role, f"Demo login failed for {role}"
        tokens[role] = d["access_token"]
        me_code, me_data = http_json("/api/v1/auth/me", token=tokens[role])
        assert me_code == 200 and me_data["role"] == role

    forbidden_code, _ = http_json(
        "/api/v1/admin/policy",
        method="PATCH",
        body={"shadow_mode_enabled": True},
        token=tokens["ANALYST"],
    )
    assert forbidden_code == 403, f"Expected 403 for ANALYST policy patch, got {forbidden_code}"

    # 4. BANK_ADMIN toggles Shadow Mode -> HIGH risk scores ALLOW silently -> reset
    admin_code, admin_pol = http_json(
        "/api/v1/admin/policy",
        method="PATCH",
        body={"shadow_mode_enabled": True, "warn_threshold": 45, "intervene_threshold": 75},
        token=tokens["BANK_ADMIN"],
    )
    assert admin_code == 200 and admin_pol["shadow_mode_enabled"] is True

    scam_payload = {
        "transaction_id": f"SHAD-{RUN_ID}",
        "customer_id": "CUS-1001",
        "beneficiary_id": "BEN-NEW-901",
        "amount": 48000,
        "call_state": "ACTIVE",
        "payment_started_during_call": "TRUE",
        "screen_share_or_remote_access": "FALSE",
        "is_new_beneficiary": True,
        "beneficiary_age_minutes": 6,
        "otp_requested_during_call": True,
        "amount_deviation_score": 0.94,
        "simulated_dot_fri_risk": "HIGH",
        "signal_source": "SIMULATED",
    }
    sc_code, sc_res = http_json("/api/v1/risk/score", method="POST", body=scam_payload, token=tokens["BANK_ADMIN"])
    assert sc_code == 200
    assert sc_res["risk_level"] == "HIGH"
    assert sc_res["recommendation"] == "ALLOW"
    assert sc_res["shadow_mode_active"] is True

    # Reset policy back cleanly
    reset_code, reset_pol = http_json(
        "/api/v1/admin/policy",
        method="PATCH",
        body={"shadow_mode_enabled": False, "warn_threshold": 45, "intervene_threshold": 75},
        token=tokens["BANK_ADMIN"],
    )
    assert reset_code == 200 and reset_pol["shadow_mode_enabled"] is False
    print("3. PASS RBAC (403 ANALYST vs 200 BANK_ADMIN) + Shadow Mode verified & reset")

    # 5. Same-Call INR 500 Known Payee -> LOW / ALLOW
    same_call_payload = {
        "transaction_id": f"DCALL-{RUN_ID}",
        "customer_id": "CUS-1004",
        "beneficiary_id": "BEN-FAMILY-01",
        "amount": 500,
        "call_state": "ACTIVE",
        "payment_started_during_call": "TRUE",
        "screen_share_or_remote_access": "FALSE",
        "signal_freshness_seconds": 1,
        "is_new_beneficiary": False,
        "beneficiary_age_minutes": 25000,
        "otp_requested_during_call": False,
        "recent_limit_change": False,
        "attempts_last_10_minutes": 1,
        "amount_deviation_score": 0.08,
        "simulated_dot_fri_risk": "NONE",
        "signal_source": "SIMULATED",
    }
    dc_code, dc_res = http_json("/api/v1/risk/score", method="POST", body=same_call_payload)
    assert dc_code == 200
    assert dc_res["risk_level"] == "LOW" and dc_res["recommendation"] == "ALLOW"
    assert dc_res["risk_index"] < 45
    print(f"4. PASS Same-Call INR 500 Known Payee: index={dc_res['risk_index']} ({dc_res['recommendation']})")

    # 6. Tamil (ta) triage endpoint
    scam_normal_code, scam_normal = http_json(
        "/api/v1/risk/score",
        method="POST",
        body={**scam_payload, "transaction_id": f"TAMIL-{RUN_ID}"},
    )
    assert scam_normal_code == 200 and scam_normal.get("case_id")
    ta_code, ta_res = http_json(
        f"/api/v1/cases/{scam_normal['case_id']}/triage",
        method="POST",
        body={
            "language": "ta",
            "on_active_call_with_stranger": True,
            "asked_for_otp_or_remote_app": True,
            "pressured_or_threatened": True,
            "customer_note": "CBI verification call",
        },
    )
    assert ta_code == 200 and ta_res.get("calm_guidance")
    assert "1930" in " ".join(ta_res.get("next_steps", []))
    print("5. PASS Tamil (ta) triage verified")

    # 7. APK Metadata & Binary Stream Download
    meta_code, meta = http_json("/api/v1/downloads/apk/metadata")
    assert meta_code == 200 and meta["available"] is True and meta["size_bytes"] > 5_000_000
    assert meta["sha256"] and len(meta["sha256"]) == 64

    apk_req = urllib.request.Request(f"{BASE}/api/v1/downloads/winch-companion.apk", method="GET")
    with urllib.request.urlopen(apk_req, timeout=20) as apk_resp:
        content_type = apk_resp.headers.get("Content-Type", "")
        apk_bytes = apk_resp.read()
        assert apk_resp.status == 200
        assert "application/vnd.android.package-archive" in content_type
        assert len(apk_bytes) == meta["size_bytes"]
    print(f"6. PASS APK metadata & stream download verified ({meta['size_mb']} MB)")
    print("\nALL UPGRADE FEATURE VERIFICATIONS PASSED!")


if __name__ == "__main__":
    main()

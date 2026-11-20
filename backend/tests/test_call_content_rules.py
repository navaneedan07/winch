"""Scenario tests for the strict call-content rules (Kekava call engine signals fused into the risk decision)."""

import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.risk_engine import WinchRiskEngine
from app.schemas import SignalInput

ENGINE = WinchRiskEngine()
STRICT = {"WINCH_SUSPEND_POST_CALL_RULES": "0", "WINCH_SUSPEND_KNOWN_PAYEE_CALL_RULES": "0"}
SUSPENDED = {"WINCH_SUSPEND_POST_CALL_RULES": "1", "WINCH_SUSPEND_KNOWN_PAYEE_CALL_RULES": "1"}
MOM = dict(beneficiary_id="PAY-MOM", is_new_beneficiary=False, beneficiary_age_minutes=525600)
RAHUL = dict(beneficiary_id="PAY-RAHUL", is_new_beneficiary=False, beneficiary_age_minutes=4320)
NEW = dict(beneficiary_id="PAY-NEW", is_new_beneficiary=True, beneficiary_age_minutes=6)


def score(amount, payee, **kw):
    base = dict(transaction_id="T-CC", customer_id="CUST-1", amount=float(amount),
                amount_deviation_score=min(1.0, amount / 7500.0), signal_source="ANDROID_COMPANION")
    base.update(payee)
    base.update(kw)
    r = ENGINE.score(SignalInput(**base), correlation_id="COR-TEST")
    return r.recommendation.value, r.risk_index, r.reason_codes


ACTIVE = dict(call_state="ACTIVE", payment_started_during_call="TRUE")
INACTIVE = dict(call_state="INACTIVE", payment_started_during_call="FALSE")

CASES = [
    # name, args, expected recommendation, a reason code that must be present (or None)
    ("legacy client, 500 to Mom on a call (unchanged)", (500, MOM, dict(ACTIVE)), "ALLOW", None),
    ("heard + clear, 500 to Mom", (500, MOM, dict(ACTIVE, call_content_status="HEARD")), "ALLOW", None),
    ("heard + SUSPICIOUS, 500 to Mom", (500, MOM, dict(ACTIVE, call_content_status="HEARD", kekava_verdict="SUSPICIOUS")), "WARN", "CALL_CONTENT_SUSPICIOUS"),
    ("heard + SUSPICIOUS, 5000 to Rahul (known payee: suspended, not frozen)", (5000, RAHUL, dict(ACTIVE, call_content_status="HEARD", kekava_verdict="SUSPICIOUS")), "WARN", "CALL_CONTENT_SUSPICIOUS"),
    ("heard + SCAM, 500 to Mom (known payee: suspended, not frozen)", (500, MOM, dict(ACTIVE, call_content_status="HEARD", kekava_verdict="SCAM")), "WARN", "ROUTINE_PAYMENT_TEMPORARILY_SUSPENDED"),
    ("heard + SCAM, 500 to a NEW payee (frozen)", (500, NEW, dict(ACTIVE, call_content_status="HEARD", kekava_verdict="SCAM")), "INTERVENE", "CALL_CONTENT_SCAM_VERDICT"),
    ("heard + SCAM, 48000 to Rahul (unusual amount: frozen)", (48000, RAHUL, dict(ACTIVE, call_content_status="HEARD", kekava_verdict="SCAM")), "INTERVENE", "CALL_CONTENT_SCAM_VERDICT"),
    ("caller asked for OTP, 500 to Mom (suspended)", (500, MOM, dict(ACTIVE, call_content_status="HEARD", otp_requested_during_call=True)), "WARN", "CALLER_ASKED_SECRET_THEN_PAYMENT"),
    ("caller asked for remote access, 500 to Mom (suspended)", (500, MOM, dict(ACTIVE, call_content_status="HEARD", screen_share_or_remote_access="TRUE")), "WARN", "CALLER_ASKED_REMOTE_ACCESS_THEN_PAYMENT"),
    ("caller pressure, 500 to Mom", (500, MOM, dict(ACTIVE, call_content_status="HEARD", kekava_pressure=True)), "WARN", "CALLER_PRESSURE_DURING_PAYMENT"),
    ("unknown content (no audio), 5000 to Rahul", (5000, RAHUL, dict(ACTIVE, call_content_status="NO_AUDIO")), "WARN", "CALL_CONTENT_UNVERIFIED"),
    ("unknown content (no audio), 500 to Mom", (500, MOM, dict(ACTIVE, call_content_status="NO_AUDIO")), "ALLOW", None),
    ("checker not running, new payee 500", (500, NEW, dict(ACTIVE, call_content_status="NOT_RUNNING")), "WARN", "NEW_PAYEE_DURING_CALL"),
    ("long call then unusual payment", (5000, RAHUL, dict(ACTIVE, call_content_status="HEARD", call_duration_seconds=1000)), "WARN", "LONG_CALL_THEN_UNUSUAL_PAYMENT"),
    ("after hang-up (5 min), SUSPICIOUS, 5000 to Rahul (suspended)", (5000, RAHUL, dict(INACTIVE, call_content_status="HEARD", kekava_verdict="SUSPICIOUS", call_ended_seconds_ago=300, seconds_since_scam_sign=320)), "WARN", "CALL_CONTENT_SUSPICIOUS"),
    ("after hang-up (5 min), SCAM, 500 to Mom (suspended)", (500, MOM, dict(INACTIVE, call_content_status="HEARD", kekava_verdict="SCAM", call_ended_seconds_ago=300, seconds_since_scam_sign=320)), "WARN", "ROUTINE_PAYMENT_TEMPORARILY_SUSPENDED"),
    ("after hang-up (5 min), SCAM, new payee 500 (frozen)", (500, NEW, dict(INACTIVE, call_content_status="HEARD", kekava_verdict="SCAM", call_ended_seconds_ago=300, seconds_since_scam_sign=320)), "INTERVENE", "CALL_CONTENT_SCAM_VERDICT"),
    ("after hang-up (2 hours), SUSPICIOUS, 500 to Mom", (500, MOM, dict(INACTIVE, call_content_status="HEARD", kekava_verdict="SUSPICIOUS", call_ended_seconds_ago=7200, seconds_since_scam_sign=7300)), "ALLOW", None),
    ("after hang-up, content never verified, new payee 48000", (48000, NEW, dict(INACTIVE, call_content_status="NO_AUDIO", call_ended_seconds_ago=200)), "INTERVENE", None),
    ("clean call, 15000 to Mom: large amount on a call is suspended", (15000, MOM, dict(ACTIVE, call_content_status="HEARD")), "WARN", "UNUSUAL_AMOUNT_DURING_CALL"),
    ("clean call, 15000 to Rahul: large amount on a call is suspended", (15000, RAHUL, dict(ACTIVE, call_content_status="HEARD")), "WARN", "UNUSUAL_AMOUNT_DURING_CALL"),
    ("clean call, 5000 to Rahul: normal-sized, allowed", (5000, RAHUL, dict(ACTIVE, call_content_status="HEARD")), "ALLOW", None),
    ("no call, 15000 to Mom: unchanged, allowed", (15000, MOM, dict(INACTIVE, call_content_status="NOT_RUNNING")), "ALLOW", None),
    ("clean call, 2nd payment in 10 min, 500 to Mom: suspended", (500, MOM, dict(ACTIVE, call_content_status="HEARD", attempts_last_10_minutes=2)), "WARN", "REPEATED_PAYMENTS_DURING_CALL"),
    ("clean call, 1st payment in 10 min, 500 to Mom: allowed", (500, MOM, dict(ACTIVE, call_content_status="HEARD", attempts_last_10_minutes=1)), "ALLOW", None),
    ("after hang-up (5 min), 3rd payment, 500 to Mom: suspended", (500, MOM, dict(INACTIVE, call_content_status="HEARD", call_ended_seconds_ago=300, attempts_last_10_minutes=3)), "WARN", "REPEATED_PAYMENTS_DURING_CALL"),
]


def test_strict_call_content_rules():
    os.environ.update(STRICT)
    failures = []
    for name, (amount, payee, kw), want, code in CASES:
        rec, idx, codes = score(amount, payee, **kw)
        ok = rec == want and (code is None or code in codes)
        print(("PASS " if ok else "FAIL ") + f"{name}: {rec} ({idx})  {codes}")
        if not ok:
            failures.append(f"{name}: expected {want} with {code}, got {rec} {codes}")
    assert not failures, "\n".join(failures)


SCAM_CALL = dict(ACTIVE, call_content_status="HEARD", kekava_verdict="SCAM", kekava_pressure=True)
AFTER = dict(INACTIVE, call_content_status="HEARD", kekava_verdict="SCAM", kekava_pressure=True, call_ended_seconds_ago=120, seconds_since_scam_sign=150)

SUSPENDED_CASES = [
    ("scam call, 500 to Mom: no freeze", (500, MOM, dict(SCAM_CALL)), ("ALLOW", "WARN"), "KNOWN_PAYEE_CALL_RULES_SUSPENDED"),
    ("scam call, 5000 to Rahul: no freeze", (5000, RAHUL, dict(SCAM_CALL)), ("ALLOW", "WARN"), "KNOWN_PAYEE_CALL_RULES_SUSPENDED"),
    ("scam call, new payee 500: still frozen", (500, NEW, dict(SCAM_CALL)), ("INTERVENE",), "CALL_CONTENT_SCAM_VERDICT"),
    ("2 min after scam call, 500 to Mom: not frozen", (500, MOM, dict(AFTER)), ("ALLOW",), None),
    ("2 min after scam call, 5000 to Rahul: not frozen", (5000, RAHUL, dict(AFTER)), ("ALLOW",), None),
    ("2 min after scam call, new payee 500: call memory suspended", (500, NEW, dict(AFTER)), ("ALLOW", "WARN"), None),
    ("scam call + OTP asked, 500 to Mom: held, not frozen", (500, MOM, dict(SCAM_CALL, otp_requested_during_call=True)), ("WARN",), "KNOWN_PAYEE_CALL_RULES_SUSPENDED"),
]


def test_suspended_rules():
    """Optional overrides (off by default): known-payee and post-call call rules switched off."""
    saved = {k: os.environ.get(k) for k in SUSPENDED}
    os.environ.update(SUSPENDED)
    try:
        _run_suspended_cases()
    finally:
        for k, v in saved.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v


def _run_suspended_cases():
    failures = []
    for name, (amount, payee, kw), want, code in SUSPENDED_CASES:
        rec, idx, codes = score(amount, payee, **kw)
        ok = rec in want and (code is None or code in codes)
        print(("PASS " if ok else "FAIL ") + f"[suspended] {name}: {rec} ({idx})  {codes}")
        if not ok:
            failures.append(f"{name}: expected {want} with {code}, got {rec} {codes}")
    assert not failures, "\n".join(failures)


if __name__ == "__main__":
    test_strict_call_content_rules()
    test_suspended_rules()
    print("all passed")

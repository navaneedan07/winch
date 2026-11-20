"""Tests for the 13-signal board, the caller verdict and the bank EWS rules."""

import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.ews import apply_ews, reset_ews, set_ews
from app.risk_engine import WinchRiskEngine
from app.schemas import SignalInput

ENGINE = WinchRiskEngine()


def sig(**kw):
    base = dict(transaction_id="T-SB", customer_id="CUST-SB", beneficiary_id="PAY-X", amount=500.0, amount_deviation_score=0.07,
                is_new_beneficiary=False, beneficiary_age_minutes=525600, signal_source="ANDROID_COMPANION")
    base.update(kw)
    return SignalInput(**base)


def score(**kw):
    return ENGINE.score(apply_ews(sig(**kw)), correlation_id="COR-T")


def test_board_has_13_signals_with_sources():
    r = score(call_state="ACTIVE", payment_started_during_call="TRUE", call_content_status="HEARD")
    ids = [b["id"] for b in r.signal_board]
    assert ids == [f"S{i:02d}" for i in range(1, 14)], ids
    assert all(b["source"] and b["status"] in ("TRIGGERED", "CLEAR", "UNAVAILABLE") for b in r.signal_board)
    s04 = next(b for b in r.signal_board if b["id"] == "S04")
    assert s04["status"] == "UNAVAILABLE"   # no caller number and no scam feed: never guessed


def test_caller_verdict_uses_call_and_bank_signals_together():
    scam = score(call_state="ACTIVE", payment_started_during_call="TRUE", call_content_status="HEARD", kekava_verdict="SCAM",
                 otp_requested_during_call=True, is_new_beneficiary=True, beneficiary_age_minutes=2, amount_deviation_score=1.0, amount=15000.0)
    assert scam.caller_assessment["label"] == "LIKELY SCAMMER" and scam.caller_assessment["confidence"] >= 75
    clean = score(call_state="ACTIVE", payment_started_during_call="TRUE", call_content_status="HEARD", kekava_verdict="CLEAR")
    assert clean.caller_assessment["label"] == "NO SCAM SIGNS"
    nocall = score(call_state="INACTIVE", payment_started_during_call="FALSE", call_content_status="NOT_RUNNING")
    assert nocall.caller_assessment["label"] == "NO CALL"


def test_coached_transfer_is_never_called_clean():
    """A frozen payment to a new payee on a live call must not be labelled 'no scam signs', even if no scam words were heard."""
    r = score(call_state="ACTIVE", payment_started_during_call="TRUE", call_content_status="HEARD", kekava_verdict="CLEAR",
              is_new_beneficiary=True, beneficiary_age_minutes=2, amount_deviation_score=1.0, amount=15000.0)
    assert r.recommendation.value == "INTERVENE"
    assert r.caller_assessment["label"] in ("SUSPICIOUS CALLER", "LIKELY SCAMMER"), r.caller_assessment
    assert any("coached" in b for b in r.caller_assessment["basis"])


def test_coached_transfer_after_a_call_is_never_called_clean():
    r = score(call_state="INACTIVE", payment_started_during_call="FALSE", call_content_status="HEARD", kekava_verdict="CLEAR",
              call_ended_seconds_ago=900, is_new_beneficiary=True, beneficiary_age_minutes=2, amount_deviation_score=1.0, amount=15000.0)
    assert r.caller_assessment["label"] in ("SUSPICIOUS CALLER", "LIKELY SCAMMER"), r.caller_assessment
    assert any("coached" in b for b in r.caller_assessment["basis"])
    no_call = score(call_state="INACTIVE", payment_started_during_call="FALSE", call_content_status="NOT_RUNNING",
                    is_new_beneficiary=True, beneficiary_age_minutes=2, amount_deviation_score=1.0, amount=15000.0)
    assert no_call.caller_assessment["label"] == "NO CALL"


def test_bank_ews_new_device_and_sim_change():
    reset_ews("CUST-SB")
    base = score(amount=15000.0, amount_deviation_score=1.0)
    assert "RECENT_DEVICE_REGISTRATION" not in base.reason_codes
    set_ews("CUST-SB", {"device_binding_age_hours": 3})
    r = score(amount=15000.0, amount_deviation_score=1.0)
    assert "RECENT_DEVICE_REGISTRATION" in r.reason_codes and r.risk_index >= 66
    r2 = score(amount=15000.0, amount_deviation_score=1.0, call_state="ACTIVE", payment_started_during_call="TRUE", call_content_status="HEARD")
    assert "CONVERGING_NEW_DEVICE_ON_CALL" in r2.reason_codes and r2.recommendation.value == "INTERVENE"
    reset_ews("CUST-SB")
    set_ews("CUST-SB", {"sim_change_hours_ago": 10})
    r3 = score(amount=15000.0, amount_deviation_score=1.0)
    assert "RECENT_SIM_CHANGE" in r3.reason_codes and r3.risk_index >= 80
    reset_ews("CUST-SB")


def test_ews_cannot_be_forged_by_the_app():
    set_ews("CUST-SB", {"device_binding_age_hours": 2})
    forged = score(device_binding_age_hours=9999, amount=15000.0, amount_deviation_score=1.0)
    assert "RECENT_DEVICE_REGISTRATION" in forged.reason_codes   # the bank's own fact wins
    reset_ews("CUST-SB")


def test_several_risky_signals_together():
    r = score(amount=15000.0, amount_deviation_score=1.0, is_new_beneficiary=True, beneficiary_age_minutes=3, recent_limit_change=True)
    assert "SEVERAL_RISKY_SIGNALS_CLOSE_TOGETHER" in r.reason_codes and r.recommendation.value == "INTERVENE"


if __name__ == "__main__":
    for n, f in list(globals().items()):
        if n.startswith("test_"):
            f(); print("PASS", n)
    print("all passed")

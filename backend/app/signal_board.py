"""The 13 WINCH signals (S01 to S13) as a board, plus a combined verdict on the caller.

Each signal says where it came from: the device (WINCH SDK), the Kekava call engine, the bank's EWS, or derived.
Signals that cannot be observed are marked UNAVAILABLE, never guessed.
"""

from typing import Any, Dict, List, Optional, Tuple

from app.schemas import CallContentStatus, CallVerdict, SignalInput, TriStateBool, TriStateCall


def _sig(sid: str, name: str, source: str, status: str, score: int, evidence: str) -> Dict[str, Any]:
    return {"id": sid, "name": name, "source": source, "status": status, "score": int(score), "evidence": evidence}


def build_signal_board(sig: SignalInput, reason_codes: List[str], ml_score: float,
                       risk_index: int) -> Tuple[List[Dict[str, Any]], Dict[str, Any]]:
    content_heard = sig.call_content_status == CallContentStatus.HEARD
    board: List[Dict[str, Any]] = []

    # S01 / S02: device call state (WINCH SDK)
    if sig.call_state == TriStateCall.UNKNOWN:
        board.append(_sig("S01", "On a call when payment started", "Device (WINCH SDK)", "UNAVAILABLE", 0, "Call state not available"))
    elif sig.call_state == TriStateCall.ACTIVE:
        board.append(_sig("S01", "On a call when payment started", "Device (WINCH SDK)", "TRIGGERED", 60, f"Call active, {sig.call_duration_seconds}s in"))
    else:
        recent = sig.call_ended_seconds_ago
        board.append(_sig("S01", "On a call when payment started", "Device (WINCH SDK)", "CLEAR", 0,
                          "No active call" if recent is None else f"Call ended {recent}s ago"))
    if sig.payment_started_during_call == TriStateBool.UNKNOWN:
        board.append(_sig("S02", "Payment screen opened during that call", "Device (WINCH SDK)", "UNAVAILABLE", 0, "Not observed"))
    elif sig.payment_started_during_call == TriStateBool.TRUE:
        board.append(_sig("S02", "Payment screen opened during that call", "Device (WINCH SDK)", "TRIGGERED", 55, "Payment started while the call was on"))
    else:
        board.append(_sig("S02", "Payment screen opened during that call", "Device (WINCH SDK)", "CLEAR", 0, "Payment not started on a call"))

    # S03: remote access request (Kekava hears the caller ask for it)
    if sig.screen_share_or_remote_access == TriStateBool.TRUE:
        board.append(_sig("S03", "Remote access or screen sharing", "Kekava engine", "TRIGGERED", 85, "Caller asked to install a remote-access app"))
    elif content_heard:
        board.append(_sig("S03", "Remote access or screen sharing", "Kekava engine", "CLEAR", 0, "Not asked on the call. Device-level detection needs a provider event"))
    else:
        board.append(_sig("S03", "Remote access or screen sharing", "Kekava engine", "UNAVAILABLE", 0, "Call content not heard"))

    # S04: caller reported as a scammer (needs a scam-report feed and the caller number)
    if sig.caller_reported_scam == TriStateBool.TRUE:
        board.append(_sig("S04", "Caller matches a scam report", "Bank EWS / scam feed", "TRIGGERED", 90, "Caller number is on a scam-report list"))
    elif sig.caller_reported_scam == TriStateBool.FALSE:
        board.append(_sig("S04", "Caller matches a scam report", "Bank EWS / scam feed", "CLEAR", 0, "Not on a scam-report list"))
    else:
        board.append(_sig("S04", "Caller matches a scam report", "Bank EWS / scam feed", "UNAVAILABLE", 0, "No caller number read and no scam-report feed connected"))

    # S05 to S07: payee, amount, velocity (bank)
    if sig.is_new_beneficiary and sig.beneficiary_age_minutes <= 30:
        board.append(_sig("S05", "New payee just before the transfer", "Bank EWS", "TRIGGERED", 70, f"Payee added {sig.beneficiary_age_minutes} min ago"))
    elif sig.is_new_beneficiary:
        board.append(_sig("S05", "New payee just before the transfer", "Bank EWS", "TRIGGERED", 45, "Payee is under 24 hours old"))
    else:
        board.append(_sig("S05", "New payee just before the transfer", "Bank EWS", "CLEAR", 0, "Established payee"))
    dev = sig.amount_deviation_score
    board.append(_sig("S06", "Unusually large payment", "Bank EWS", "TRIGGERED" if dev >= 0.5 else "CLEAR", int(dev * 100) if dev >= 0.5 else 0,
                      f"Amount is {int(dev * 100)}% of the unusual-amount scale"))
    n = sig.attempts_last_10_minutes
    board.append(_sig("S07", "Several attempts in a short time", "Device + bank", "TRIGGERED" if n >= 2 else "CLEAR", 70 if n >= 3 else (45 if n >= 2 else 0),
                      f"{n} payment attempt(s) in 10 minutes"))

    # S08, S09, S13: device and SIM events (bank EWS)
    if sig.device_binding_age_hours is None:
        board.append(_sig("S08", "Recently registered device", "Bank EWS", "UNAVAILABLE", 0, "No device-binding data"))
    elif sig.device_binding_age_hours < 24:
        board.append(_sig("S08", "Recently registered device", "Bank EWS", "TRIGGERED", 65, f"Device registered {sig.device_binding_age_hours} h ago"))
    else:
        board.append(_sig("S08", "Recently registered device", "Bank EWS", "CLEAR", 0, f"Device registered {sig.device_binding_age_hours // 24} days ago"))
    board.append(_sig("S09", "Limit or security setting changed", "Bank EWS", "TRIGGERED" if sig.recent_limit_change else "CLEAR",
                      60 if sig.recent_limit_change else 0, "Limit or security change recently" if sig.recent_limit_change else "No recent change"))

    # S10: OTP or PIN asked for on the call (Kekava); the bank would add its OTP-issued event
    if sig.otp_requested_during_call:
        board.append(_sig("S10", "OTP / PIN asked for during the call", "Kekava engine + bank", "TRIGGERED", 90, "Caller asked for an OTP, PIN or password"))
    elif content_heard:
        board.append(_sig("S10", "OTP / PIN asked for during the call", "Kekava engine + bank", "CLEAR", 0, "Not asked on the call"))
    else:
        board.append(_sig("S10", "OTP / PIN asked for during the call", "Kekava engine + bank", "UNAVAILABLE", 0, "Call content not heard"))

    # S11: behaviour differs from normal (model score)
    behaviour = int(round(ml_score))
    board.append(_sig("S11", "Payment differs from normal behaviour", "WINCH risk model", "TRIGGERED" if behaviour >= 45 else "CLEAR", behaviour if behaviour >= 45 else 0,
                      f"Behaviour model score {behaviour}"))

    # S12: several risky signals together (derived)
    risky = {"S03", "S05", "S06", "S08", "S09", "S10", "S13"}
    # S13 is appended below, so count after it is known
    if sig.sim_change_hours_ago is None:
        s13 = _sig("S13", "Recent SIM or device change", "Bank EWS", "CLEAR", 0, "No recent SIM change")
    elif sig.sim_change_hours_ago < 72:
        s13 = _sig("S13", "Recent SIM or device change", "Bank EWS", "TRIGGERED", 70, f"SIM changed {sig.sim_change_hours_ago} h ago")
    else:
        s13 = _sig("S13", "Recent SIM or device change", "Bank EWS", "CLEAR", 0, f"SIM changed {sig.sim_change_hours_ago // 24} days ago")
    hit = [b["id"] for b in board if b["id"] in risky and b["status"] == "TRIGGERED"] + (["S13"] if s13["status"] == "TRIGGERED" else [])
    board.append(_sig("S12", "Several risky signals close together", "Derived", "TRIGGERED" if len(hit) >= 3 else "CLEAR",
                      80 if len(hit) >= 3 else 0, ("Together: " + ", ".join(hit)) if len(hit) >= 3 else f"{len(hit)} of the risky signals present"))
    board.append(s13)
    board.sort(key=lambda b: int(b["id"][1:]))
    return board, assess_caller(sig, board, risk_index)


def assess_caller(sig: SignalInput, board: List[Dict[str, Any]], risk_index: int) -> Dict[str, Any]:
    """Combine what Kekava heard with the bank's signals into one view of the caller."""
    on_or_after = sig.call_state == TriStateCall.ACTIVE or sig.call_ended_seconds_ago is not None
    if not on_or_after:
        return {"label": "NO CALL", "confidence": 0, "basis": ["No call around this payment"], "call_content": sig.call_content_status.value}
    verified = sig.call_content_status == CallContentStatus.HEARD
    base = {CallVerdict.SCAM: 85, CallVerdict.SUSPICIOUS: 55, CallVerdict.CLEAR: 10}[sig.kekava_verdict] if verified else 20
    basis: List[str] = []
    if verified:
        basis.append({"SCAM": "Kekava heard clear scam signs on the call", "SUSPICIOUS": "Kekava heard some scam signs on the call",
                      "CLEAR": "Kekava heard the call and found no scam signs"}[sig.kekava_verdict.value])
    else:
        basis.append("Call content could not be checked, so the verdict leans on the bank's signals")
    bonus = 0
    for b in board:
        if b["status"] != "TRIGGERED":
            continue
        if b["id"] in ("S10", "S03"):
            bonus += 10; basis.append(b["name"] + ": " + b["evidence"])
        elif b["id"] == "S04":
            bonus += 15; basis.append("Caller number is on a scam-report list")
        elif b["id"] in ("S05", "S06", "S08", "S13", "S12"):
            bonus += 5; basis.append(b["name"])
    if sig.kekava_pressure:
        bonus += 5; basis.append("Caller used pressure, threats or urgency")
    # A coached transfer looks like this even when the call content was not recognised: a live call, a new payee,
    # and an unusually large amount together. The bank's converging pattern then lifts the verdict to at least suspicious.
    near_call = sig.call_state == TriStateCall.ACTIVE or sig.call_ended_seconds_ago is not None
    coached = near_call and any(b["id"] == "S05" and b["status"] == "TRIGGERED" for b in board) \
        and any(b["id"] == "S06" and b["status"] == "TRIGGERED" for b in board)
    if coached:
        basis.insert(1, "Payment looks coached: a new payee and an unusual amount, on or just after a call")
    confidence = min(99, base + bonus)
    if coached:
        confidence = max(confidence, 62 if risk_index < 90 else 68)
    label = "LIKELY SCAMMER" if confidence >= 75 else ("SUSPICIOUS CALLER" if confidence >= 45 else "NO SCAM SIGNS")
    return {"label": label, "confidence": confidence, "basis": basis[:6], "call_content": sig.call_content_status.value,
            "risk_index": risk_index}

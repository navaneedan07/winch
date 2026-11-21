"""Synchronous <50ms hybrid contextual risk engine composed of pure functions."""

import os
import time
from typing import Any, List, Optional, Tuple

import joblib
import numpy as np
import pandas as pd

from app.signal_board import build_signal_board
from app.schemas import (
    CallContentStatus,
    CallVerdict,
    DotFriRisk,
    Recommendation,
    RiskAssessmentResponse,
    RiskLevel,
    ShapDriver,
    SignalInput,
    TriStateBool,
    TriStateCall,
)

MODEL_PATH = os.path.join(os.path.dirname(__file__), "..", "ml", "artifacts", "model_bundle.joblib")


def evaluate_signal_coverage(sig: SignalInput) -> Tuple[List[str], float]:
    """Compute explicit missing/stale device signals and coverage ratio.

    Missing or stale values are preserved explicitly and never coerced to False.

    Args:
        sig: Inbound transaction and device context payload.

    Returns:
        Tuple of ``(missing_or_stale_flags, signal_coverage_ratio)``.
    """
    missing_or_stale: List[str] = []
    available_count = 0
    total_tracked = 4

    if sig.call_state == TriStateCall.UNKNOWN:
        missing_or_stale.append("CALL_STATE_UNAVAILABLE")
    else:
        available_count += 1

    if sig.payment_started_during_call == TriStateBool.UNKNOWN:
        missing_or_stale.append("PAYMENT_DURING_CALL_UNKNOWN")
    else:
        available_count += 1

    if sig.screen_share_or_remote_access == TriStateBool.UNKNOWN:
        missing_or_stale.append("DEVICE_SCREEN_SHARE_UNKNOWN")
    else:
        available_count += 1

    if (
        sig.call_state == TriStateCall.ACTIVE
        and sig.call_content_status in (CallContentStatus.NOT_RUNNING, CallContentStatus.NO_AUDIO)
    ):
        missing_or_stale.append("CALL_CONTENT_UNVERIFIED")

    if (sig.signal_freshness_seconds or 0) > 60:
        missing_or_stale.append("STALE_DEVICE_SIGNAL")
    else:
        available_count += 1

    return missing_or_stale, round(available_count / total_tracked, 2)


RECENT_CALL_SECONDS = 1800   # call findings still count for 30 minutes after hang-up


def _suspended(name: str) -> bool:
    """Optional OVERRIDES that switch parts of the call rules OFF. Default is OFF, so the strict rules apply.

    Default policy: a payment to a known payee (normal amount) is SUSPENDED for a while when a call looks like a scam,
    never hard-frozen; a new payee or an unusual amount is frozen. Findings count for 30 minutes after hang-up.

    WINCH_SUSPEND_POST_CALL_RULES=1         -> call findings stop counting once the call has ended
    WINCH_SUSPEND_KNOWN_PAYEE_CALL_RULES=1  -> call findings are ignored for payments to known (non-new) payees
    """
    return os.getenv(name, "0") == "1"


LONG_CALL_SECONDS = 900


def evaluate_call_content_rules(sig: SignalInput) -> Tuple[List[str], int]:
    """Strict rules that make the call itself part of the payment decision.

    Fires only for clients that report call content (``call_content_status`` != NOT_REPORTED), so older clients behave as before.
    Unknown call content during an active call is never treated as safe.
    """
    codes: List[str] = []
    floor = 0
    if sig.call_content_status == CallContentStatus.NOT_REPORTED:
        return codes, floor

    active = sig.call_state == TriStateCall.ACTIVE
    recent = (
        sig.call_ended_seconds_ago is not None
        and sig.call_ended_seconds_ago <= RECENT_CALL_SECONDS
        and not _suspended("WINCH_SUSPEND_POST_CALL_RULES")
    )
    in_window = active or recent

    if not sig.is_new_beneficiary and _suspended("WINCH_SUSPEND_KNOWN_PAYEE_CALL_RULES"):
        if in_window and (
            sig.kekava_verdict != CallVerdict.CLEAR
            or sig.otp_requested_during_call
            or sig.screen_share_or_remote_access == TriStateBool.TRUE
            or sig.kekava_pressure
        ):
            codes.append("KNOWN_PAYEE_CALL_RULES_SUSPENDED")
        return codes, 0
    risky_payee = sig.is_new_beneficiary and sig.beneficiary_age_minutes <= 1440
    unusual_amount = sig.amount_deviation_score >= 0.50
    stale = sig.seconds_since_scam_sign is not None and sig.seconds_since_scam_sign > RECENT_CALL_SECONDS

    if in_window and not stale and sig.kekava_verdict == CallVerdict.SCAM:
        codes.append("CALL_CONTENT_SCAM_VERDICT")
        floor = max(floor, 92)
    elif in_window and not stale and sig.kekava_verdict == CallVerdict.SUSPICIOUS:
        codes.append("CALL_CONTENT_SUSPICIOUS")
        floor = max(floor, 80 if (risky_payee or unusual_amount) else 62)

    if in_window and sig.otp_requested_during_call:
        codes.append("CALLER_ASKED_SECRET_THEN_PAYMENT")
        floor = max(floor, 80)

    if in_window and sig.screen_share_or_remote_access == TriStateBool.TRUE:
        codes.append("CALLER_ASKED_REMOTE_ACCESS_THEN_PAYMENT")
        floor = max(floor, 82)

    if in_window and not stale and sig.kekava_pressure:
        codes.append("CALLER_PRESSURE_DURING_PAYMENT")
        floor = max(floor, 82 if (risky_payee or unusual_amount) else 66)

    if active and risky_payee:
        codes.append("NEW_PAYEE_DURING_CALL")
        floor = max(floor, 66)

    if active and sig.call_duration_seconds >= LONG_CALL_SECONDS and unusual_amount:
        codes.append("LONG_CALL_THEN_UNUSUAL_PAYMENT")
        floor = max(floor, 66)

    if active and sig.call_content_status in (CallContentStatus.NOT_RUNNING, CallContentStatus.NO_AUDIO) \
            and (risky_payee or unusual_amount):
        codes.append("CALL_CONTENT_UNVERIFIED")
        floor = max(floor, 66)

    if (
        not active
        and recent
        and risky_payee
        and unusual_amount
        and not (sig.kekava_verdict == CallVerdict.CLEAR and sig.call_content_status == CallContentStatus.HEARD)
    ):
        codes.append("PAYMENT_SOON_AFTER_UNVERIFIED_CALL")
        floor = max(floor, 66)

    # A large payment during a live call is suspended even to a known payee, and so are repeated payments in a short time:
    # these are exactly what a coached victim does before any scam sign has been heard.
    if active and sig.amount_deviation_score >= 0.70:
        codes.append("UNUSUAL_AMOUNT_DURING_CALL")
        floor = max(floor, 66)
    if in_window and sig.attempts_last_10_minutes >= 2:
        codes.append("REPEATED_PAYMENTS_DURING_CALL")
        floor = max(floor, 66)

    # A routine payment (existing payee, normal amount) is only ever SUSPENDED for a while, never hard-frozen:
    # the customer can release it after the call ends and a cooling-off. New payees and unusual amounts stay frozen.
    routine = (not sig.is_new_beneficiary) and sig.amount_deviation_score < 0.70
    if routine and floor > 66:
        codes.append("ROUTINE_PAYMENT_TEMPORARILY_SUSPENDED")
        floor = 66

    return codes, floor


def evaluate_deterministic_rules(sig: SignalInput) -> Tuple[List[str], int]:
    """Evaluate transparent banking policy rules and minimum risk floor.

    Args:
        sig: Inbound transaction and device context payload.

    Returns:
        Tuple of ``(triggered_reason_codes, minimum_rule_floor_index)``.
    """
    reason_codes: List[str] = []
    rule_floor = 0

    if sig.call_state == TriStateCall.ACTIVE and sig.payment_started_during_call == TriStateBool.TRUE:
        reason_codes.append("ACTIVE_CALL_DURING_PAYMENT")
        rule_floor = max(rule_floor, 38)

    if sig.otp_requested_during_call:
        reason_codes.append("OTP_REQUESTED_DURING_CALL")
        rule_floor = max(rule_floor, 55)

    if sig.screen_share_or_remote_access == TriStateBool.TRUE:
        reason_codes.append("REMOTE_ACCESS_OR_SCREEN_SHARE_ACTIVE")
        rule_floor = max(rule_floor, 68)

    if sig.is_new_beneficiary and sig.beneficiary_age_minutes <= 30:
        reason_codes.append("NEW_BENEFICIARY_UNDER_30M")

    if sig.recent_limit_change:
        reason_codes.append("RECENT_LIMIT_INCREASE")

    if sig.amount_deviation_score >= 0.70:
        reason_codes.append("UNUSUAL_TRANSACTION_AMOUNT")

    if sig.attempts_last_10_minutes >= 3:
        reason_codes.append("HIGH_ATTEMPT_VELOCITY")

    if sig.simulated_dot_fri_risk == DotFriRisk.HIGH:
        reason_codes.append("SIMULATED_DOT_FRI_HIGH_RISK")
        rule_floor = max(rule_floor, 60)

    if (
        sig.call_state == TriStateCall.ACTIVE
        and sig.is_new_beneficiary
        and (sig.otp_requested_during_call or sig.amount_deviation_score >= 0.70)
    ):
        reason_codes.append("CONVERGING_VISHING_COERCION_PATTERN")
        rule_floor = max(rule_floor, 84)

    if (
        sig.screen_share_or_remote_access == TriStateBool.TRUE
        and (sig.recent_limit_change or sig.is_new_beneficiary)
        and sig.amount_deviation_score >= 0.70
    ):
        reason_codes.append("CONVERGING_REMOTE_ACCESS_TAKEOVER")
        rule_floor = max(rule_floor, 82)

    # Bank EWS signals: recently registered device (S08) and recent SIM change (S13)
    recent_device = sig.device_binding_age_hours is not None and sig.device_binding_age_hours < 24
    unusual_or_new = sig.amount_deviation_score >= 0.50 or (sig.is_new_beneficiary and sig.beneficiary_age_minutes <= 1440)
    if recent_device:
        reason_codes.append("RECENT_DEVICE_REGISTRATION")
        rule_floor = max(rule_floor, 66 if unusual_or_new else 45)
        if unusual_or_new and sig.call_state == TriStateCall.ACTIVE:
            reason_codes.append("CONVERGING_NEW_DEVICE_ON_CALL")
            rule_floor = max(rule_floor, 84)
    if sig.sim_change_hours_ago is not None and sig.sim_change_hours_ago < 72:
        reason_codes.append("RECENT_SIM_CHANGE")
        rule_floor = max(rule_floor, 80 if unusual_or_new else 62)

    call_codes, call_floor = evaluate_call_content_rules(sig)
    for code in call_codes:
        if code not in reason_codes:
            reason_codes.append(code)
    rule_floor = max(rule_floor, call_floor)

    # S12: several risky signals close together
    risky_codes = {"NEW_BENEFICIARY_UNDER_30M", "UNUSUAL_TRANSACTION_AMOUNT", "RECENT_LIMIT_INCREASE", "RECENT_DEVICE_REGISTRATION",
                   "RECENT_SIM_CHANGE", "OTP_REQUESTED_DURING_CALL", "REMOTE_ACCESS_OR_SCREEN_SHARE_ACTIVE"}
    if len(risky_codes.intersection(reason_codes)) >= 3:
        reason_codes.append("SEVERAL_RISKY_SIGNALS_CLOSE_TOGETHER")
        rule_floor = max(rule_floor, 84)

    return reason_codes, rule_floor


def build_feature_dataframe(sig: SignalInput, feature_cols: List[str]) -> pd.DataFrame:
    """Convert a ``SignalInput`` contract into an ordered single-row feature DataFrame.

    Args:
        sig: Inbound transaction and device context payload.
        feature_cols: Expected column order from the trained model artifact.

    Returns:
        Single-row pandas DataFrame ready for scikit-learn / SHAP inference.
    """
    row = {
        "is_call_active_num": (
            1
            if sig.call_state == TriStateCall.ACTIVE
            else (0 if sig.call_state == TriStateCall.INACTIVE else -1)
        ),
        "call_known_flag": 0 if sig.call_state == TriStateCall.UNKNOWN else 1,
        "payment_during_call_num": (
            1
            if sig.payment_started_during_call == TriStateBool.TRUE
            else (0 if sig.payment_started_during_call == TriStateBool.FALSE else -1)
        ),
        "screen_share_active_num": (
            1
            if sig.screen_share_or_remote_access == TriStateBool.TRUE
            else (0 if sig.screen_share_or_remote_access == TriStateBool.FALSE else -1)
        ),
        "is_new_beneficiary": 1 if sig.is_new_beneficiary else 0,
        "beneficiary_age_minutes": sig.beneficiary_age_minutes,
        "otp_during_call": 1 if sig.otp_requested_during_call else 0,
        "recent_limit_change": 1 if sig.recent_limit_change else 0,
        "attempts_last_10_minutes": sig.attempts_last_10_minutes,
        "amount_deviation_score": sig.amount_deviation_score,
        "dot_fri_risk_num": (
            2
            if sig.simulated_dot_fri_risk == DotFriRisk.HIGH
            else (1 if sig.simulated_dot_fri_risk == DotFriRisk.MEDIUM else 0)
        ),
    }
    return pd.DataFrame([row])[feature_cols]


def _normalize_shap_vector(explainer: Any, feature_row: pd.DataFrame) -> np.ndarray:
    """Normalize TreeExplainer / PermutationExplainer outputs to a 1D array."""
    if hasattr(explainer, "shap_values"):
        shap_vals = explainer.shap_values(feature_row)
    else:
        shap_vals = explainer(feature_row).values

    arr = np.asarray(shap_vals[1] if isinstance(shap_vals, list) else shap_vals)
    if arr.ndim == 3:
        return arr[0, :, 1]
    if arr.ndim == 2:
        return arr[0]
    return arr


def compute_shap_drivers(
    explainer: Any,
    feature_row: pd.DataFrame,
    feature_cols: List[str],
    top_k: int = 4,
) -> List[ShapDriver]:
    """Compute top-k SHAP attributions sorted by absolute contribution.

    Args:
        explainer: Fitted SHAP explainer from ``model_bundle.joblib``.
        feature_row: Single-row ordered feature DataFrame.
        feature_cols: Ordered list of feature names.
        top_k: Maximum number of drivers to return.

    Returns:
        List of ``ShapDriver`` instances; returns empty list on explainer error.
    """
    drivers: List[ShapDriver] = []
    try:
        row_shap = _normalize_shap_vector(explainer, feature_row)
        pairs = sorted(
            zip(feature_cols, row_shap, feature_row.iloc[0].values),
            key=lambda item: abs(float(item[1])),
            reverse=True,
        )[:top_k]
        for feat, imp, val in pairs:
            drivers.append(ShapDriver(feature=feat, impact=round(float(imp), 4), value=str(val)))
    except Exception:
        return []
    return drivers


def classify_risk_policy(
    risk_index: int,
    warn_threshold: int = 45,
    intervene_threshold: int = 75,
) -> Tuple[RiskLevel, Recommendation]:
    """Map bounded 0-100 risk index to issuing-bank policy tier and recommendation.

    Args:
        risk_index: Bounded integer risk score between 0 and 100.
        warn_threshold: Score floor triggering MEDIUM / WARN review.
        intervene_threshold: Score floor triggering HIGH / INTERVENE hold.

    Returns:
        Tuple of ``(RiskLevel, Recommendation)``.
    """
    if risk_index >= intervene_threshold:
        return RiskLevel.HIGH, Recommendation.INTERVENE
    if risk_index >= warn_threshold:
        return RiskLevel.MEDIUM, Recommendation.WARN
    return RiskLevel.LOW, Recommendation.ALLOW


class WinchRiskEngine:
    """Orchestrates sub-50ms contextual rules, calibrated ML inference, and SHAP."""

    def __init__(self, model_path: str = MODEL_PATH):
        """Load the pre-trained model bundle if available on disk and warm up predictors."""
        self.bundle: Optional[dict] = joblib.load(model_path) if os.path.exists(model_path) else None
        if self.bundle is not None:
            try:
                feature_cols = self.bundle["feature_cols"]
                warmup_row = pd.DataFrame([[0.0] * len(feature_cols)], columns=feature_cols)
                scoring_model = self.bundle.get("calibrated_model", self.bundle["model"])
                scoring_model.predict_proba(warmup_row)
                compute_shap_drivers(self.bundle["explainer"], warmup_row, feature_cols, top_k=1)
            except Exception:
                pass

    def score(
        self,
        sig: SignalInput,
        correlation_id: str,
        warn_threshold: int = 45,
        intervene_threshold: int = 75,
        shadow_mode_enabled: bool = False,
    ) -> RiskAssessmentResponse:
        """Score a transaction synchronously without touching any LLM path.

        Args:
            sig: Inbound transaction and contextual signal payload.
            correlation_id: Trace identifier for auditing and logging.
            warn_threshold: Bank-configured WARN policy cutoff.
            intervene_threshold: Bank-configured INTERVENE policy cutoff.
            shadow_mode_enabled: When True, keep analyst scoring/alerts active while forcing
                ``recommendation = ALLOW`` (zero customer friction during silent pilots).

        Returns:
            Full ``RiskAssessmentResponse`` containing risk index, SHAP drivers,
            explicit unknown/stale disclosures, and issuing-bank recommendation.
        """
        t0 = time.perf_counter()

        missing_or_stale, signal_coverage = evaluate_signal_coverage(sig)
        reason_codes, rule_floor = evaluate_deterministic_rules(sig)

        shap_drivers: List[ShapDriver] = []
        ml_score = 0.0
        model_version = "rules-only-fallback"

        if self.bundle is not None:
            model_version = self.bundle["model_version"]
            feature_cols = self.bundle["feature_cols"]
            feature_row = build_feature_dataframe(sig, feature_cols)
            scoring_model = self.bundle.get("calibrated_model", self.bundle["model"])
            ml_prob = float(scoring_model.predict_proba(feature_row)[0, 1])
            ml_score = ml_prob * 100.0
            shap_drivers = compute_shap_drivers(
                self.bundle["explainer"], feature_row, feature_cols, top_k=4
            )

        risk_index = int(round(max(min(ml_score, 99.0), float(rule_floor))))
        if not reason_codes and risk_index < 30:
            reason_codes.append("WITHIN_CUSTOMER_BASELINE")

        risk_level, recommendation = classify_risk_policy(
            risk_index,
            warn_threshold=warn_threshold,
            intervene_threshold=intervene_threshold,
        )
        if shadow_mode_enabled:
            recommendation = Recommendation.ALLOW
            if "SHADOW_MODE_SILENT_AUDIT" not in reason_codes:
                reason_codes.append("SHADOW_MODE_SILENT_AUDIT")

        board, caller = build_signal_board(sig, reason_codes, ml_score, risk_index)
        latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)

        return RiskAssessmentResponse(
            transaction_id=sig.transaction_id,
            correlation_id=correlation_id,
            risk_index=risk_index,
            risk_level=risk_level,
            reason_codes=reason_codes,
            shap_drivers=shap_drivers,
            missing_or_stale_signals=missing_or_stale,
            model_version=model_version,
            signal_coverage=signal_coverage,
            recommendation=recommendation,
            decision_owner="ISSUING_BANK",
            latency_ms=latency_ms,
            is_simulated=True,
            shadow_mode_active=shadow_mode_enabled,
            signal_board=board,
            caller_assessment=caller,
        )

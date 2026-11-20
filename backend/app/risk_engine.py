"""Synchronous <50ms hybrid contextual risk engine composed of pure functions."""

import os
import time
from typing import Any, List, Optional, Tuple

import joblib
import numpy as np
import pandas as pd

from app.schemas import (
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

    if (sig.signal_freshness_seconds or 0) > 60:
        missing_or_stale.append("STALE_DEVICE_SIGNAL")
    else:
        available_count += 1

    return missing_or_stale, round(available_count / total_tracked, 2)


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
        """Load the pre-trained model bundle if available on disk."""
        self.bundle: Optional[dict] = joblib.load(model_path) if os.path.exists(model_path) else None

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
        )

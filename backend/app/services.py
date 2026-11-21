"""Reusable domain and persistence service functions for WINCH workflows."""

import hashlib
import os
from datetime import datetime
from typing import Any, Dict, Optional, Tuple

from sqlalchemy.orm import Session

from app.config import settings
from app.schemas import (
    BankPolicyUpdateRequest,
    FeedbackRequest,
    ProtectiveActionRequest,
    RiskAssessmentResponse,
    RiskLevel,
    SignalInput,
)
from app.storage import (
    AlertRow,
    AnalystFeedbackRow,
    BankPolicyRow,
    InvestigationCaseRow,
    ProtectiveActionRow,
    RiskAssessmentRow,
    SessionLocal,
    SignalEventRow,
    TransactionRow,
)
from app.utils import (
    from_json_str,
    generate_prefixed_id,
    to_json_str,
    utc_now,
    write_audit_log,
)


def find_idempotent_assessment(
    db: Session,
    idempotency_key: Optional[str],
) -> Optional[RiskAssessmentResponse]:
    """Return a cached assessment if the idempotency key was already evaluated.

    Args:
        db: Active database session.
        idempotency_key: Optional client-supplied deduplication key.

    Returns:
        Cached ``RiskAssessmentResponse`` with ``cached_idempotent_replay=True``
        when found, otherwise ``None``.
    """
    if not idempotency_key:
        return None
    existing_txn = (
        db.query(TransactionRow)
        .filter(TransactionRow.idempotency_key == idempotency_key)
        .first()
    )
    if not existing_txn:
        return None
    prev = (
        db.query(RiskAssessmentRow)
        .filter(RiskAssessmentRow.transaction_id == existing_txn.transaction_id)
        .order_by(RiskAssessmentRow.id.desc())
        .first()
    )
    if not prev:
        return None
    cached = from_json_str(prev.full_response_json, default={})
    cached["cached_idempotent_replay"] = True
    return RiskAssessmentResponse(**cached)


def build_case_facts(payload: SignalInput, result: RiskAssessmentResponse) -> Dict[str, Any]:
    """Assemble strict SQL-backed facts passed to the async Gemma 4 Copilot.

    Args:
        payload: Inbound transaction and contextual signal payload.
        result: Computed synchronous risk assessment.

    Returns:
        Dictionary containing strictly observed transaction & risk fields.
    """
    return {
        "transaction_id": payload.transaction_id,
        "amount": payload.amount,
        "currency": payload.currency,
        "call_state": payload.call_state.value,
        "is_new_beneficiary": payload.is_new_beneficiary,
        "beneficiary_age_minutes": payload.beneficiary_age_minutes,
        "otp_requested_during_call": payload.otp_requested_during_call,
        "screen_share_or_remote_access": payload.screen_share_or_remote_access.value,
        "call_content_status": payload.call_content_status.value,
        "kekava_verdict": payload.kekava_verdict.value,
        "risk_index": result.risk_index,
        "risk_level": result.risk_level.value,
        "reason_codes": result.reason_codes,
    }


def persist_scored_transaction(
    db: Session,
    payload: SignalInput,
    result: RiskAssessmentResponse,
    correlation_id: str,
    created_at: Optional[datetime] = None,
    actor: str = "risk_engine_sync",
    initial_brief: Optional[Dict[str, Any]] = None,
) -> Tuple[Optional[str], Optional[str]]:
    """Persist transaction, raw signal, alert/case (if medium/high), assessment, and audit log.

    Args:
        db: Active database session.
        payload: Inbound signal payload.
        result: Scored ``RiskAssessmentResponse`` (mutated with ``alert_id`` & ``case_id``).
        correlation_id: Trace identifier for this scoring evaluation.
        created_at: Optional timestamp override (used by ledger seeding).
        actor: Audit log actor label.
        initial_brief: Optional pre-computed brief (used when seeding offline).

    Returns:
        Tuple of ``(alert_id, case_id)`` or ``(None, None)`` for LOW risk.
    """
    ts = created_at or utc_now()

    existing_txn = (
        db.query(TransactionRow)
        .filter(TransactionRow.transaction_id == payload.transaction_id)
        .first()
    )
    if not existing_txn:
        db.add(
            TransactionRow(
                transaction_id=payload.transaction_id,
                customer_id=payload.customer_id,
                beneficiary_id=payload.beneficiary_id,
                amount=payload.amount,
                currency=payload.currency,
                idempotency_key=payload.idempotency_key,
                signal_source=payload.signal_source,
                created_at_utc=ts,
            )
        )

    db.add(
        SignalEventRow(
            transaction_id=payload.transaction_id,
            correlation_id=correlation_id,
            raw_payload_json=payload.model_dump_json(),
            freshness_seconds=payload.signal_freshness_seconds or 0,
            signal_source=payload.signal_source,
            created_at_utc=ts,
        )
    )

    alert_id: Optional[str] = None
    case_id: Optional[str] = None
    prior_alert = (
        db.query(AlertRow)
        .filter(AlertRow.transaction_id == payload.transaction_id)
        .order_by(AlertRow.created_at_utc.desc())
        .first()
        if result.risk_level in (RiskLevel.MEDIUM, RiskLevel.HIGH)
        else None
    )
    prior_case = (
        db.query(InvestigationCaseRow).filter(InvestigationCaseRow.alert_id == prior_alert.alert_id).first()
        if prior_alert
        else None
    )
    if prior_alert is not None and prior_case is not None:
        # Re-scoring the same payment (for example as call signals change): update the one case, never duplicate it.
        alert_id, case_id = prior_alert.alert_id, prior_case.case_id
        result.alert_id, result.case_id = alert_id, case_id
        if result.risk_level == RiskLevel.HIGH and prior_alert.risk_level != RiskLevel.HIGH.value:
            prior_alert.risk_level = RiskLevel.HIGH.value
            prior_alert.priority = "P1_HIGH"
        prior_case.updated_at_utc = ts
    elif result.risk_level in (RiskLevel.MEDIUM, RiskLevel.HIGH):
        alert_id = generate_prefixed_id("ALT")
        case_id = generate_prefixed_id("CAS")
        result.alert_id = alert_id
        result.case_id = case_id

        db.add(
            AlertRow(
                alert_id=alert_id,
                transaction_id=payload.transaction_id,
                risk_level=result.risk_level.value,
                priority="P1_HIGH" if result.risk_level == RiskLevel.HIGH else "P2_MEDIUM",
                created_at_utc=ts,
            )
        )
        db.add(
            InvestigationCaseRow(
                case_id=case_id,
                alert_id=alert_id,
                transaction_id=payload.transaction_id,
                analyst_brief_json=to_json_str(initial_brief) if initial_brief else None,
                created_at_utc=ts,
                updated_at_utc=ts,
            )
        )

    db.add(
        RiskAssessmentRow(
            transaction_id=payload.transaction_id,
            correlation_id=correlation_id,
            risk_index=result.risk_index,
            risk_level=result.risk_level.value,
            recommendation=result.recommendation.value,
            reason_codes_json=to_json_str(result.reason_codes),
            shap_drivers_json=to_json_str([d.model_dump() for d in result.shap_drivers]),
            missing_signals_json=to_json_str(result.missing_or_stale_signals),
            model_version=result.model_version,
            signal_coverage=result.signal_coverage,
            latency_ms=result.latency_ms,
            full_response_json=result.model_dump_json(),
            created_at_utc=ts,
        )
    )
    write_audit_log(
        db=db,
        actor=actor,
        action=f"SCORED_{result.risk_level.value}",
        resource=payload.transaction_id,
        correlation_id=correlation_id,
        created_at=ts,
    )
    return alert_id, case_id


def save_async_analyst_brief(
    case_id: str,
    brief: Dict[str, Any],
    correlation_id: str,
) -> None:
    """Persist an asynchronously generated Gemma 4 brief onto an investigation case.

    Args:
        case_id: Target investigation case ID.
        brief: Structured brief dictionary produced by ``WinchAICopilot``.
        correlation_id: Trace identifier linking the async job to the scoring event.
    """
    db = SessionLocal()
    try:
        case = (
            db.query(InvestigationCaseRow)
            .filter(InvestigationCaseRow.case_id == case_id)
            .first()
        )
        if case:
            case.analyst_brief_json = to_json_str(brief)
            case.updated_at_utc = utc_now()
            write_audit_log(
                db=db,
                actor="ai_copilot_async",
                action="ANALYST_BRIEF_GENERATED",
                resource=case_id,
                correlation_id=correlation_id,
            )
            db.commit()
    finally:
        db.close()


def serialize_alert_summary(db: Session, alert: AlertRow) -> Dict[str, Any]:
    """Join an alert row with its case, transaction, and latest risk assessment."""
    case = (
        db.query(InvestigationCaseRow)
        .filter(InvestigationCaseRow.alert_id == alert.alert_id)
        .first()
    )
    txn = (
        db.query(TransactionRow)
        .filter(TransactionRow.transaction_id == alert.transaction_id)
        .first()
    )
    assess = (
        db.query(RiskAssessmentRow)
        .filter(RiskAssessmentRow.transaction_id == alert.transaction_id)
        .order_by(RiskAssessmentRow.id.desc())
        .first()
    )
    return {
        "alert_id": alert.alert_id,
        "case_id": case.case_id if case else None,
        "transaction_id": alert.transaction_id,
        "amount": txn.amount if txn else None,
        "signal_source": txn.signal_source if txn else None,
        "risk_level": alert.risk_level,
        "risk_index": assess.risk_index if assess else None,
        "reason_codes": from_json_str(assess.reason_codes_json, []) if assess else [],
        "shap_drivers": from_json_str(assess.shap_drivers_json, []) if assess else [],
        "status": case.status if case else alert.status,
        "analyst_brief": from_json_str(case.analyst_brief_json) if case else None,
        "triage_result": from_json_str(case.triage_result_json) if case else None,
        "created_at_utc": alert.created_at_utc,
    }


def serialize_case_detail(db: Session, case: InvestigationCaseRow) -> Dict[str, Any]:
    """Assemble full case details including SHAP attributions, brief, and triage."""
    txn = (
        db.query(TransactionRow)
        .filter(TransactionRow.transaction_id == case.transaction_id)
        .first()
    )
    assess = (
        db.query(RiskAssessmentRow)
        .filter(RiskAssessmentRow.transaction_id == case.transaction_id)
        .order_by(RiskAssessmentRow.id.desc())
        .first()
    )
    return {
        "case_id": case.case_id,
        "alert_id": case.alert_id,
        "transaction_id": case.transaction_id,
        "status": case.status,
        "notes": case.notes,
        "amount": txn.amount if txn else None,
        "risk_index": assess.risk_index if assess else None,
        "risk_level": assess.risk_level if assess else None,
        "reason_codes": from_json_str(assess.reason_codes_json, []) if assess else [],
        "shap_drivers": from_json_str(assess.shap_drivers_json, []) if assess else [],
        "analyst_brief": from_json_str(case.analyst_brief_json),
        "triage_result": from_json_str(case.triage_result_json),
        "created_at_utc": case.created_at_utc,
        "updated_at_utc": case.updated_at_utc,
    }


def build_evidence_pack_payload(db: Session, case: InvestigationCaseRow) -> Dict[str, Any]:
    """Build and store a simulated 1930 / cybercrime.gov.in evidence summary pack."""
    txn = (
        db.query(TransactionRow)
        .filter(TransactionRow.transaction_id == case.transaction_id)
        .first()
    )
    assess = (
        db.query(RiskAssessmentRow)
        .filter(RiskAssessmentRow.transaction_id == case.transaction_id)
        .order_by(RiskAssessmentRow.id.desc())
        .first()
    )
    actions = (
        db.query(ProtectiveActionRow)
        .filter(ProtectiveActionRow.transaction_id == case.transaction_id)
        .all()
    )
    pack = {
        "document_title": "WINCH DEMO EVIDENCE SUMMARY (SIMULATED — DO NOT SUBMIT)",
        "case_id": case.case_id,
        "transaction_id": case.transaction_id,
        "timestamp_utc": txn.created_at_utc.isoformat() if txn and txn.created_at_utc else None,
        "amount_inr": txn.amount if txn else None,
        "beneficiary_id": txn.beneficiary_id if txn else None,
        "risk_index": assess.risk_index if assess else None,
        "reason_codes": from_json_str(assess.reason_codes_json, []) if assess else [],
        "analyst_brief": from_json_str(case.analyst_brief_json),
        "customer_triage": from_json_str(case.triage_result_json),
        "mock_protective_actions": [a.action_type for a in actions],
        "official_reporting_references": {
            "india_helpline": "1930",
            "portal": "https://cybercrime.gov.in",
            "disclaimer": "Demo guidance only; no automatic official submission performed.",
        },
    }
    case.evidence_pack_json = to_json_str(pack)
    db.commit()
    return pack


def record_analyst_feedback(
    db: Session,
    case: InvestigationCaseRow,
    fb: FeedbackRequest,
    created_at: Optional[datetime] = None,
) -> Dict[str, str]:
    """Persist analyst outcome feedback in the isolated ``analyst_feedback`` table."""
    ts = created_at or utc_now()
    db.add(
        AnalystFeedbackRow(
            case_id=case.case_id,
            transaction_id=case.transaction_id,
            outcome_label=fb.outcome_label,
            scam_mo_tag=fb.scam_mo_tag,
            reviewer=fb.reviewer,
            notes=fb.notes,
            created_at_utc=ts,
        )
    )
    case.status = f"CLOSED_{fb.outcome_label}"
    case.notes = fb.notes
    case.updated_at_utc = ts
    write_audit_log(
        db=db,
        actor=fb.reviewer,
        action=f"FEEDBACK_{fb.outcome_label}",
        resource=case.case_id,
        correlation_id=generate_prefixed_id("COR", length=10),
        created_at=ts,
    )
    db.commit()
    return {
        "status": "feedback_recorded",
        "case_id": case.case_id,
        "case_status": case.status,
    }


def record_mock_protective_action(
    db: Session,
    req: ProtectiveActionRequest,
) -> Dict[str, Any]:
    """Record a simulated protective action without altering any external bank account."""
    db.add(
        ProtectiveActionRow(
            transaction_id=req.transaction_id,
            case_id=req.case_id,
            action_type=req.action_type,
            is_simulated=True,
        )
    )
    write_audit_log(
        db=db,
        actor="protective_action_mock",
        action=req.action_type,
        resource=req.transaction_id,
        correlation_id=generate_prefixed_id("COR", length=10),
    )
    db.commit()
    return {"status": "MOCK_RECORDED", "action_type": req.action_type, "is_simulated": True}


def compute_analytics_overview(db: Session) -> Dict[str, Any]:
    """Compute summary counts across evaluated risk tiers and analyst feedback labels."""
    return {
        "total_evaluated": db.query(RiskAssessmentRow).count(),
        "high_risk_count": (
            db.query(RiskAssessmentRow).filter(RiskAssessmentRow.risk_level == "HIGH").count()
        ),
        "medium_risk_count": (
            db.query(RiskAssessmentRow).filter(RiskAssessmentRow.risk_level == "MEDIUM").count()
        ),
        "low_risk_count": (
            db.query(RiskAssessmentRow).filter(RiskAssessmentRow.risk_level == "LOW").count()
        ),
        "analyst_labels_collected": db.query(AnalystFeedbackRow).count(),
        "is_simulated": True,
    }


def get_active_bank_policy(db: Session) -> Dict[str, Any]:
    """Fetch the issuing bank's active scoring thresholds and Shadow Mode setting."""
    row = db.query(BankPolicyRow).filter(BankPolicyRow.policy_id == "DEFAULT").first()
    if not row:
        row = BankPolicyRow(
            policy_id="DEFAULT",
            shadow_mode_enabled=False,
            warn_threshold=45,
            intervene_threshold=75,
            updated_by="system_seed",
            updated_at_utc=utc_now(),
        )
        db.add(row)
        db.commit()
        db.refresh(row)
    return {
        "policy_id": row.policy_id,
        "shadow_mode_enabled": bool(row.shadow_mode_enabled),
        "warn_threshold": int(row.warn_threshold),
        "intervene_threshold": int(row.intervene_threshold),
        "decision_owner": "ISSUING_BANK",
        "updated_by": row.updated_by,
        "updated_at_utc": row.updated_at_utc.isoformat() if row.updated_at_utc else None,
    }


def update_bank_policy(
    db: Session,
    req: BankPolicyUpdateRequest,
    actor_email: str,
) -> Dict[str, Any]:
    """Update Shadow Mode and policy threshold settings with ordering validation."""
    row = db.query(BankPolicyRow).filter(BankPolicyRow.policy_id == "DEFAULT").first()
    if not row:
        get_active_bank_policy(db)
        row = db.query(BankPolicyRow).filter(BankPolicyRow.policy_id == "DEFAULT").first()

    next_warn = req.warn_threshold if req.warn_threshold is not None else row.warn_threshold
    next_intervene = (
        req.intervene_threshold if req.intervene_threshold is not None else row.intervene_threshold
    )
    if next_warn >= next_intervene:
        raise ValueError("warn_threshold must remain strictly below intervene_threshold")

    if req.shadow_mode_enabled is not None:
        row.shadow_mode_enabled = req.shadow_mode_enabled
    row.warn_threshold = next_warn
    row.intervene_threshold = next_intervene
    row.updated_by = actor_email
    row.updated_at_utc = utc_now()

    write_audit_log(
        db=db,
        actor=actor_email,
        action="BANK_POLICY_UPDATED",
        resource=f"shadow={row.shadow_mode_enabled};warn={next_warn};intervene={next_intervene}",
        correlation_id=generate_prefixed_id("COR", length=10),
    )
    db.commit()
    db.refresh(row)
    return get_active_bank_policy(db)


def resolve_apk_file_path() -> str:
    """Resolve the absolute filesystem path to the compiled Android Companion APK."""
    configured = settings.apk_download_path
    if os.path.isabs(configured):
        return configured
    backend_root = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    return os.path.abspath(os.path.join(backend_root, configured))


def compute_apk_metadata() -> Dict[str, Any]:
    """Compute SHA-256 digest, size, and compliance guarantees for the companion APK."""
    apk_path = resolve_apk_file_path()
    available = os.path.isfile(apk_path)
    size_bytes = os.path.getsize(apk_path) if available else 0
    sha256_hex: Optional[str] = None
    if available:
        digest = hashlib.sha256()
        with open(apk_path, "rb") as handle:
            for chunk in iter(lambda: handle.read(65536), b""):
                digest.update(chunk)
        sha256_hex = digest.hexdigest()

    return {
        "available": available,
        "filename": "winch-companion-poc.apk",
        "version": "0.3-demobank",
        "package_id": "com.winch.demobank",
        "size_bytes": size_bytes,
        "size_mb": round(size_bytes / (1024 * 1024), 2) if size_bytes else 0.0,
        "sha256": sha256_hex,
        "download_path": "/api/v1/downloads/winch-companion.apk",
        "permissions": [
            "android.permission.INTERNET",
            "android.permission.READ_PHONE_STATE (opt-in call state)",
            "android.permission.RECORD_AUDIO (opt-in Kekava speaker mode)",
            "android.permission.FOREGROUND_SERVICE_MICROPHONE",
            "android.permission.POST_NOTIFICATIONS",
        ],
        "security_guarantees": [
            "Demo Bank + embedded WINCH SDK + Kekava on-device call engine",
            "Zero call audio recordings saved; zero transcripts sent to server (flags & timings only)",
            "13-signal provenance board (S01-S13), caller verdict & 1930 report pack built in",
            "Defaults to live Cloud Run API (https://winch-api-ptpw3k6b6a-el.a.run.app, editable in Settings)",
        ],
    }

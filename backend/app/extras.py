"""Extra WINCH endpoints: bank EWS feed, consented customer reports, authority (1930 / cybercrime.gov.in) report packs,
and the data feed for the risk-team console page. Additive: nothing here changes the existing scoring endpoints."""

import json
import os
from datetime import timedelta
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from sqlalchemy import Column, DateTime, Integer, String, Text
from sqlalchemy.orm import Session

from app import ews
from app.services import build_evidence_pack_payload
from app.storage import (
    Base,
    InvestigationCaseRow,
    ProtectiveActionRow,
    RiskAssessmentRow,
    SignalEventRow,
    TransactionRow,
    get_db,
)
from app.utils import from_json_str, generate_prefixed_id, to_json_str, utc_now, write_audit_log

router = APIRouter()

FORBIDDEN_REPORT_KEYS = {"audio", "transcript", "call_text", "recording", "speech", "text"}


class CustomerReportRow(Base):
    """A report the customer chose to share with the bank's risk analysis team. Flags and timings only."""

    __tablename__ = "customer_reports"
    id = Column(Integer, primary_key=True, autoincrement=True)
    case_id = Column(String(64), index=True)
    transaction_id = Column(String(64), index=True)
    consent_json = Column(Text)
    report_json = Column(Text)
    created_at_utc = Column(DateTime, default=utc_now)


class AuthorityReportRow(Base):
    """A report pack prepared for 1930 / cybercrime.gov.in. The customer files it; nothing is submitted automatically."""

    __tablename__ = "authority_reports"
    id = Column(Integer, primary_key=True, autoincrement=True)
    case_id = Column(String(64), index=True)
    transaction_id = Column(String(64), index=True)
    reference = Column(String(64))
    status = Column(String(48))
    pack_json = Column(Text)
    created_at_utc = Column(DateTime, default=utc_now)


class ConsentRecord(BaseModel):
    granted: bool
    scope: List[str] = Field(default_factory=list)
    granted_at: Optional[str] = None
    version: str = "1"


class CustomerReportRequest(BaseModel):
    consent: ConsentRecord
    report: Dict[str, Any]


class AuthorityReportRequest(BaseModel):
    consent: ConsentRecord
    note: str = Field(default="", max_length=400)


class EwsUpdate(BaseModel):
    device_binding_age_hours: Optional[int] = Field(default=None, ge=0)
    sim_change_hours_ago: Optional[int] = Field(default=None, ge=0)
    recent_limit_change: Optional[bool] = None


def _case(db: Session, case_id: str) -> InvestigationCaseRow:
    case = db.query(InvestigationCaseRow).filter(InvestigationCaseRow.case_id == case_id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    return case


def _find_forbidden(obj: Any, path: str = "") -> Optional[str]:
    if isinstance(obj, dict):
        for k, v in obj.items():
            if str(k).lower() in FORBIDDEN_REPORT_KEYS:
                return f"{path}/{k}"
            hit = _find_forbidden(v, f"{path}/{k}")
            if hit:
                return hit
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            hit = _find_forbidden(v, f"{path}[{i}]")
            if hit:
                return hit
    return None


# ----------------------------- bank EWS -----------------------------
@router.get("/api/v1/ews/{customer_id}")
def read_ews(customer_id: str):
    """The bank's early-warning facts for a customer (simulated feed)."""
    return {"customer_id": customer_id, "facts": ews.get_ews(customer_id), "is_simulated": True}


@router.put("/api/v1/ews/{customer_id}")
def update_ews(customer_id: str, body: EwsUpdate):
    """Demo control: change what the bank's EWS reports (for example a recent SIM swap)."""
    return {"customer_id": customer_id, "facts": ews.set_ews(customer_id, body.model_dump(exclude_none=True)), "is_simulated": True}


@router.delete("/api/v1/ews/{customer_id}")
def reset_customer_ews(customer_id: str):
    return {"customer_id": customer_id, "facts": ews.reset_ews(customer_id), "is_simulated": True}


# ----------------------------- consented customer report -----------------------------
@router.post("/api/v1/cases/{case_id}/customer-report")
def submit_customer_report(case_id: str, req: CustomerReportRequest, db: Session = Depends(get_db)):
    """Store a report the customer chose to share with the risk analysis team. Requires explicit consent.

    Only flags, scores and timings are accepted. Audio, transcripts and call text are refused.
    """
    case = _case(db, case_id)
    if not req.consent.granted:
        raise HTTPException(status_code=403, detail="Consent is required to share a report")
    bad = _find_forbidden(req.report)
    if bad:
        raise HTTPException(status_code=400, detail=f"Reports may not contain audio or call text (found {bad})")
    raw = to_json_str(req.report)
    if len(raw) > 40_000:
        raise HTTPException(status_code=413, detail="Report too large")
    consent = req.consent.model_dump()
    consent["recorded_at_utc"] = utc_now().isoformat()
    row = CustomerReportRow(case_id=case.case_id, transaction_id=case.transaction_id, consent_json=to_json_str(consent), report_json=raw)
    db.add(row)
    write_audit_log(db=db, actor="customer_consented_report", action="CUSTOMER_REPORT_SHARED", resource=case.case_id,
                    correlation_id=generate_prefixed_id("COR", length=10))
    db.commit()
    return {"status": "report_received", "case_id": case.case_id, "report_id": row.id, "consent_recorded": True}


# ----------------------------- 1930 / cybercrime.gov.in report pack -----------------------------
@router.post("/api/v1/cases/{case_id}/report-authorities")
def prepare_authority_report(case_id: str, req: AuthorityReportRequest, db: Session = Depends(get_db)):
    """Prepare the report pack for 1930 and cybercrime.gov.in. The customer files it; the demo never submits anything."""
    case = _case(db, case_id)
    if not req.consent.granted:
        raise HTTPException(status_code=403, detail="Consent is required to prepare a report for the authorities")
    pack = build_evidence_pack_payload(db, case)
    reports = db.query(CustomerReportRow).filter(CustomerReportRow.case_id == case.case_id).order_by(CustomerReportRow.id.desc()).first()
    reference = "SIM-" + generate_prefixed_id("RPT", length=8)
    pack = dict(pack)
    pack["document_title"] = "WINCH CASE SUMMARY FOR 1930 / CYBERCRIME.GOV.IN (SIMULATED: DO NOT SUBMIT AS IS)"
    pack["reference"] = reference
    pack["customer_note"] = req.note
    pack["call_summary"] = from_json_str(reports.report_json, {}).get("call_summary") if reports else None
    pack["how_to_file"] = [
        "Call 1930 (National Cyber Crime Helpline) as soon as you can. Say this reference and the amount.",
        "File the complaint at https://cybercrime.gov.in under 'Report Financial Fraud'. Add the payee, amount, date and time from this summary.",
        "Call your bank on the number printed on your card and ask them to hold or reverse the payment.",
        "Block your card and UPI if you shared any details. Do not talk to the caller again.",
    ]
    row = AuthorityReportRow(case_id=case.case_id, transaction_id=case.transaction_id, reference=reference,
                             status="PREPARED_FOR_CUSTOMER_TO_FILE", pack_json=to_json_str(pack))
    db.add(row)
    write_audit_log(db=db, actor="customer", action="AUTHORITY_REPORT_PREPARED", resource=case.case_id,
                    correlation_id=generate_prefixed_id("COR", length=10))
    db.commit()
    return {"status": row.status, "reference": reference, "pack": pack, "channels": ["1930 helpline (call)", "cybercrime.gov.in (portal)"],
            "disclaimer": "Demo only. Nothing was submitted to the authorities. The customer files the report."}


# ----------------------------- risk-team console -----------------------------
def _ist(dt) -> str:
    return (dt + timedelta(hours=5, minutes=30)).strftime("%H:%M:%S") if dt else ""


@router.get("/api/v1/console/cases")
def console_cases(limit: int = 30, db: Session = Depends(get_db)):
    """Everything the risk team console shows, per case: payment, 13-signal board, caller verdict, consented reports."""
    rows = db.query(InvestigationCaseRow).order_by(InvestigationCaseRow.created_at_utc.desc()).limit(min(limit, 100)).all()
    out: List[Dict[str, Any]] = []
    for case in rows:
        txn = db.query(TransactionRow).filter(TransactionRow.transaction_id == case.transaction_id).first()
        assess = (db.query(RiskAssessmentRow).filter(RiskAssessmentRow.transaction_id == case.transaction_id)
                  .order_by(RiskAssessmentRow.id.desc()).first())
        full = from_json_str(assess.full_response_json, {}) if assess else {}
        reports = db.query(CustomerReportRow).filter(CustomerReportRow.case_id == case.case_id).order_by(CustomerReportRow.id).all()
        auth = db.query(AuthorityReportRow).filter(AuthorityReportRow.case_id == case.case_id).order_by(AuthorityReportRow.id.desc()).first()
        actions = db.query(ProtectiveActionRow).filter(ProtectiveActionRow.transaction_id == case.transaction_id).order_by(ProtectiveActionRow.id).all()
        triage = from_json_str(case.triage_result_json, {}) or {}
        sig_row = (db.query(SignalEventRow).filter(SignalEventRow.transaction_id == case.transaction_id)
                   .order_by(SignalEventRow.id.desc()).first())
        sp = from_json_str(sig_row.raw_payload_json, {}) if sig_row else {}
        out.append({
            # What the bank saw about the call when it scored the payment (used for the call ribbon)
            "call_context": {
                "state": sp.get("call_state"), "duration_s": sp.get("call_duration_seconds", 0),
                "since_sign_s": sp.get("seconds_since_scam_sign"), "ended_ago_s": sp.get("call_ended_seconds_ago"),
                "verdict": sp.get("kekava_verdict"), "content": sp.get("call_content_status"),
            } if sp else None,
            "case_id": case.case_id,
            "transaction_id": case.transaction_id,
            "status": case.status,
            "created_utc": case.created_at_utc.isoformat() if case.created_at_utc else None,
            "created_ist": _ist(case.created_at_utc),
            "updated_ist": _ist(case.updated_at_utc),
            "amount": txn.amount if txn else None,
            "beneficiary_id": txn.beneficiary_id if txn else None,
            "risk_index": assess.risk_index if assess else None,
            "recommendation": assess.recommendation if assess else None,
            "reason_codes": from_json_str(assess.reason_codes_json, []) if assess else [],
            "signal_board": full.get("signal_board", []),
            "caller_assessment": full.get("caller_assessment"),
            "kekava_flags": (triage.get("inputs") or {}),
            "customer_reports": [{"id": r.id, "at_ist": _ist(r.created_at_utc), "consent": from_json_str(r.consent_json, {}),
                                  "report": from_json_str(r.report_json, {})} for r in reports],
            "authority_report": ({"reference": auth.reference, "status": auth.status, "at_ist": _ist(auth.created_at_utc)} if auth else None),
            "protective_actions": [{"action": a.action_type, "at_ist": _ist(a.created_at_utc)} for a in actions],
        })
    return out


@router.get("/console")
def console_page():
    path = os.path.join(os.path.dirname(__file__), "..", "console", "index.html")
    if not os.path.exists(path):
        raise HTTPException(status_code=404, detail="Console page missing")
    return FileResponse(path, media_type="text/html")

"""Reset and seed WINCH PoC SQLite database using shared application services."""

import os
import sys
from datetime import datetime, timedelta, timezone

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.ai_copilot import WinchAICopilot
from app.risk_engine import WinchRiskEngine
from app.schemas import (
    DotFriRisk,
    FeedbackRequest,
    RiskLevel,
    SignalInput,
    TriStateBool,
    TriStateCall,
)
from app.services import (
    build_case_facts,
    persist_scored_transaction,
    record_analyst_feedback,
)
from app.storage import (
    Base,
    InvestigationCaseRow,
    SessionLocal,
    _seed_demo_customers,
    engine,
)

DEMO_LEDGER = [
    ("SEED-101", "CUS-1001", "BEN-CBI-901", 45000, "ACTIVE", "TRUE", "FALSE", 2, True, 8, True, False, 2, 0.92, "HIGH", "ANDROID_COMPANION", "CONFIRMED_SCAM", "DIGITAL_ARREST"),
    ("SEED-102", "CUS-1002", "BEN-KYC-402", 32000, "ACTIVE", "TRUE", "TRUE", 3, True, 15, True, True, 3, 0.85, "MEDIUM", "SIMULATED", "CONFIRMED_SCAM", "REMOTE_ACCESS_KYC"),
    ("SEED-103", "CUS-1003", "BEN-VEL-303", 18500, "INACTIVE", "FALSE", "FALSE", 4, True, 45, False, False, 4, 0.78, "NONE", "SIMULATED", "FALSE_POSITIVE", "URGENT_FAMILY_TRANSFER"),
    ("SEED-104", "CUS-1004", "BEN-TRAI-77", 68000, "ACTIVE", "TRUE", "FALSE", 1, True, 5, True, True, 2, 0.95, "HIGH", "ANDROID_COMPANION", "CONFIRMED_SCAM", "TRAI_IMPERSONATION"),
    ("SEED-105", "CUS-1005", "BEN-MULE-19", 24000, "INACTIVE", "FALSE", "FALSE", 5, True, 25, False, False, 5, 0.81, "MEDIUM", "SIMULATED", None, None),
    ("SEED-106", "CUS-1001", "BEN-ANY-112", 52000, "UNKNOWN", "UNKNOWN", "TRUE", 12, True, 11, False, True, 3, 0.89, "MEDIUM", "SIMULATED", "CONFIRMED_SCAM", "ANYDESK_SCREEN_SHARE"),
    ("SEED-107", "CUS-1002", "BEN-CUS-881", 29500, "ACTIVE", "TRUE", "FALSE", 3, True, 19, True, False, 1, 0.87, "HIGH", "SIMULATED", None, None),
    ("SEED-108", "CUS-1003", "BEN-NEW-555", 22000, "UNKNOWN", "UNKNOWN", "FALSE", 95, True, 12, False, False, 2, 0.74, "NONE", "SIMULATED", "INCONCLUSIVE", "STALE_SIGNAL_REVIEW"),
    ("SEED-109", "CUS-1004", "BEN-VEL-812", 14200, "INACTIVE", "FALSE", "FALSE", 6, True, 38, False, False, 4, 0.72, "NONE", "SIMULATED", None, None),
    ("SEED-110", "CUS-ANDROID-01", "BEN-COER-44", 39000, "ACTIVE", "TRUE", "FALSE", 2, True, 9, True, False, 2, 0.90, "HIGH", "ANDROID_COMPANION", None, None),
    ("SEED-111", "CUS-1001", "BEN-RENT-01", 12500, "INACTIVE", "FALSE", "FALSE", 1, False, 28800, False, False, 1, 0.14, "NONE", "SIMULATED", None, None),
    ("SEED-112", "CUS-1002", "BEN-GROC-09", 840, "INACTIVE", "FALSE", "FALSE", 1, False, 14400, False, False, 1, 0.08, "NONE", "SIMULATED", None, None),
    ("SEED-113", "CUS-1003", "BEN-FAM-03", 3200, "ACTIVE", "TRUE", "FALSE", 2, False, 36000, False, False, 1, 0.19, "NONE", "ANDROID_COMPANION", None, None),
    ("SEED-114", "CUS-1004", "BEN-UTIL-02", 2150, "INACTIVE", "FALSE", "FALSE", 1, False, 40000, False, False, 1, 0.11, "NONE", "SIMULATED", None, None),
    ("SEED-115", "CUS-1005", "BEN-MED-07", 1450, "INACTIVE", "FALSE", "FALSE", 2, False, 19500, False, False, 1, 0.16, "NONE", "SIMULATED", None, None),
    ("SEED-116", "CUS-1001", "BEN-FUEL-04", 1900, "INACTIVE", "FALSE", "FALSE", 1, False, 21000, False, False, 1, 0.10, "NONE", "SIMULATED", None, None),
    ("SEED-117", "CUS-1002", "BEN-BOOK-11", 650, "INACTIVE", "FALSE", "FALSE", 1, False, 9000, False, False, 1, 0.05, "NONE", "SIMULATED", None, None),
    ("SEED-118", "CUS-1003", "BEN-PHARM-2", 980, "INACTIVE", "FALSE", "FALSE", 1, False, 16000, False, False, 1, 0.09, "NONE", "SIMULATED", None, None),
    ("SEED-119", "CUS-1004", "BEN-SIP-001", 5000, "INACTIVE", "FALSE", "FALSE", 1, False, 43000, False, False, 1, 0.22, "NONE", "SIMULATED", None, None),
    ("SEED-120", "CUS-1005", "BEN-CAFE-08", 420, "ACTIVE", "TRUE", "FALSE", 1, False, 12000, False, False, 1, 0.06, "NONE", "SIMULATED", None, None),
]


def _build_signal_from_row(row: tuple, event_ts: datetime) -> SignalInput:
    """Convert a synthetic ledger tuple into a validated ``SignalInput`` instance."""
    (
        txn_id,
        cust_id,
        ben_id,
        amt,
        call_st,
        pay_call,
        scr_sh,
        fresh,
        is_new,
        ben_age,
        otp_call,
        lim_chg,
        att_10m,
        amt_dev,
        fri,
        src,
        _,
        _,
    ) = row
    return SignalInput(
        transaction_id=txn_id,
        customer_id=cust_id,
        beneficiary_id=ben_id,
        amount=float(amt),
        idempotency_key=f"IDEM-{txn_id}",
        call_state=TriStateCall(call_st),
        payment_started_during_call=TriStateBool(pay_call),
        screen_share_or_remote_access=TriStateBool(scr_sh),
        signal_freshness_seconds=fresh,
        is_new_beneficiary=is_new,
        beneficiary_age_minutes=ben_age,
        otp_requested_during_call=otp_call,
        recent_limit_change=lim_chg,
        attempts_last_10_minutes=att_10m,
        amount_deviation_score=amt_dev,
        simulated_dot_fri_risk=DotFriRisk(fri),
        signal_source=src,
        event_timestamp=event_ts,
    )


def seed_database() -> None:
    """Recreate SQLite tables and populate realistic demo transactions, cases, and feedback."""
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    _seed_demo_customers()

    risk_engine = WinchRiskEngine()
    copilot = WinchAICopilot()
    copilot.client = None  # Use offline deterministic grounded briefs during seeding

    db = SessionLocal()
    now = datetime.now(timezone.utc)
    alerts_created = 0
    feedback_created = 0

    try:
        for idx, row in enumerate(DEMO_LEDGER):
            ts = now - timedelta(minutes=(len(DEMO_LEDGER) - idx) * 9)
            sig = _build_signal_from_row(row, ts)
            cor_id = f"COR-SEED-{idx + 1:03d}"
            res = risk_engine.score(sig, correlation_id=cor_id)

            initial_brief = None
            if res.risk_level in (RiskLevel.MEDIUM, RiskLevel.HIGH):
                facts = build_case_facts(sig, res)
                initial_brief = copilot.generate_analyst_brief(facts)
                alerts_created += 1

            _, case_id = persist_scored_transaction(
                db=db,
                payload=sig,
                result=res,
                correlation_id=cor_id,
                created_at=ts,
                actor="seed_demo_ledger",
                initial_brief=initial_brief,
            )

            fb_label, fb_tag = row[16], row[17]
            if case_id and fb_label:
                db.flush()
                case_row = (
                    db.query(InvestigationCaseRow)
                    .filter(InvestigationCaseRow.case_id == case_id)
                    .first()
                )
                if case_row:
                    record_analyst_feedback(
                        db=db,
                        case=case_row,
                        fb=FeedbackRequest(
                            outcome_label=fb_label,
                            scam_mo_tag=fb_tag,
                            reviewer="senior_fraud_analyst",
                            notes="Seeded institutional historical review",
                        ),
                        created_at=ts + timedelta(minutes=4),
                    )
                    feedback_created += 1

        db.commit()
        print(
            f"Seeded {len(DEMO_LEDGER)} transactions, {alerts_created} alerts/cases, "
            f"and {feedback_created} isolated feedback labels."
        )
    finally:
        db.close()


if __name__ == "__main__":
    seed_database()

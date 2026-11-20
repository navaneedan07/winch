"""SQLAlchemy 9-table persistence layer with immutable assessments & isolated feedback."""

from datetime import datetime, timezone
from typing import Generator

from sqlalchemy import Boolean, Column, DateTime, Float, Integer, String, Text, create_engine
from sqlalchemy.orm import Session, declarative_base, sessionmaker

from app.config import settings


def _utc_now() -> datetime:
    """Return current UTC timestamp for SQLAlchemy column defaults."""
    return datetime.now(timezone.utc)


connect_args = {"check_same_thread": False} if settings.database_url.startswith("sqlite") else {}
engine = create_engine(settings.database_url, connect_args=connect_args, pool_pre_ping=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


class CustomerRow(Base):
    """Synthetic demo customer profile baseline (contains zero real PII)."""

    __tablename__ = "customers"
    customer_id = Column(String(64), primary_key=True)
    display_alias = Column(String(64))
    avg_30d_amount_inr = Column(Float, default=2500.0)
    is_simulated = Column(Boolean, default=True)
    created_at_utc = Column(DateTime, default=_utc_now)


class TransactionRow(Base):
    """Immutable simulated transaction initiation record."""

    __tablename__ = "transactions"
    transaction_id = Column(String(64), primary_key=True)
    customer_id = Column(String(64), index=True)
    beneficiary_id = Column(String(64))
    amount = Column(Float)
    currency = Column(String(8), default="INR")
    idempotency_key = Column(String(128), unique=True, nullable=True)
    status = Column(String(32), default="EVALUATED")
    signal_source = Column(String(32), default="SIMULATED")
    created_at_utc = Column(DateTime, default=_utc_now)


class SignalEventRow(Base):
    """Immutable raw device/bank signal event payload."""

    __tablename__ = "signal_events"
    id = Column(Integer, primary_key=True, autoincrement=True)
    transaction_id = Column(String(64), index=True)
    correlation_id = Column(String(64), index=True)
    raw_payload_json = Column(Text)
    freshness_seconds = Column(Integer, default=0)
    signal_source = Column(String(32))
    created_at_utc = Column(DateTime, default=_utc_now)


class RiskAssessmentRow(Base):
    """Historical immutable synchronous risk assessment output."""

    __tablename__ = "risk_assessments"
    id = Column(Integer, primary_key=True, autoincrement=True)
    transaction_id = Column(String(64), index=True)
    correlation_id = Column(String(64))
    risk_index = Column(Integer)
    risk_level = Column(String(16))
    recommendation = Column(String(32))
    reason_codes_json = Column(Text)
    shap_drivers_json = Column(Text)
    missing_signals_json = Column(Text)
    model_version = Column(String(64))
    signal_coverage = Column(Float)
    latency_ms = Column(Float)
    decision_owner = Column(String(32), default="ISSUING_BANK")
    is_simulated = Column(Boolean, default=True)
    full_response_json = Column(Text)
    created_at_utc = Column(DateTime, default=_utc_now)


class AlertRow(Base):
    """Auto-generated alert record for MEDIUM and HIGH risk assessments."""

    __tablename__ = "alerts"
    alert_id = Column(String(64), primary_key=True)
    transaction_id = Column(String(64), index=True)
    risk_level = Column(String(16))
    priority = Column(String(16))
    status = Column(String(32), default="OPEN")
    assigned_analyst = Column(String(64), default="unassigned")
    created_at_utc = Column(DateTime, default=_utc_now)


class InvestigationCaseRow(Base):
    """Analyst investigation case storing async Gemma brief, triage, and 1930 pack."""

    __tablename__ = "investigation_cases"
    case_id = Column(String(64), primary_key=True)
    alert_id = Column(String(64), index=True)
    transaction_id = Column(String(64), index=True)
    status = Column(String(32), default="OPEN")
    analyst_brief_json = Column(Text, nullable=True)
    triage_result_json = Column(Text, nullable=True)
    evidence_pack_json = Column(Text, nullable=True)
    notes = Column(Text, default="")
    created_at_utc = Column(DateTime, default=_utc_now)
    updated_at_utc = Column(DateTime, default=_utc_now)


class AnalystFeedbackRow(Base):
    """Isolated analyst outcome labels kept separate from model predictions."""

    __tablename__ = "analyst_feedback"
    id = Column(Integer, primary_key=True, autoincrement=True)
    case_id = Column(String(64), index=True)
    transaction_id = Column(String(64), index=True)
    outcome_label = Column(String(32))
    scam_mo_tag = Column(String(64), nullable=True)
    reviewer = Column(String(64))
    notes = Column(Text, default="")
    created_at_utc = Column(DateTime, default=_utc_now)


class ProtectiveActionRow(Base):
    """Simulated customer/analyst protective actions (mock only)."""

    __tablename__ = "protective_actions"
    id = Column(Integer, primary_key=True, autoincrement=True)
    transaction_id = Column(String(64), index=True)
    case_id = Column(String(64), nullable=True)
    action_type = Column(String(64))
    status = Column(String(32), default="MOCK_RECORDED")
    is_simulated = Column(Boolean, default=True)
    created_at_utc = Column(DateTime, default=_utc_now)


class AuditLogRow(Base):
    """Append-only audit trail across sync scoring, async AI, and analyst actions."""

    __tablename__ = "audit_logs"
    id = Column(Integer, primary_key=True, autoincrement=True)
    actor = Column(String(64))
    action = Column(String(64))
    resource = Column(String(128))
    correlation_id = Column(String(64))
    created_at_utc = Column(DateTime, default=_utc_now)


class UserRow(Base):
    """Authenticated portal users with salted bcrypt credentials and RBAC role."""

    __tablename__ = "users"
    user_id = Column(String(64), primary_key=True)
    email = Column(String(128), unique=True, index=True, nullable=False)
    full_name = Column(String(128), nullable=False)
    role = Column(String(32), default="DEMO_USER", nullable=False)
    organization = Column(String(128), default="Demo Partner", nullable=False)
    password_hash = Column(String(256), nullable=False)
    auth_provider = Column(String(32), default="local_jwt", nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at_utc = Column(DateTime, default=_utc_now)


class BankPolicyRow(Base):
    """Mutable issuing-bank policy thresholds and Shadow Mode toggle managed by BANK_ADMIN."""

    __tablename__ = "bank_policy_config"
    policy_id = Column(String(32), primary_key=True)
    shadow_mode_enabled = Column(Boolean, default=False, nullable=False)
    warn_threshold = Column(Integer, default=45, nullable=False)
    intervene_threshold = Column(Integer, default=75, nullable=False)
    updated_by = Column(String(128), default="system_seed", nullable=False)
    updated_at_utc = Column(DateTime, default=_utc_now)


SYNTHETIC_CUSTOMERS = [
    ("CUS-1001", "Demo User A (Simulated)", 3200.0),
    ("CUS-1002", "Demo User B (Simulated)", 2800.0),
    ("CUS-1003", "Demo User C (Simulated)", 2100.0),
    ("CUS-1004", "Demo User D (Simulated)", 1800.0),
    ("CUS-1005", "Demo User E (Simulated)", 2500.0),
    ("CUS-ANDROID-01", "Android Companion Demo (Simulated)", 3000.0),
]


def _seed_demo_customers() -> None:
    """Populate synthetic customer baseline profiles if missing."""
    db = SessionLocal()
    try:
        for cid, alias, avg_amt in SYNTHETIC_CUSTOMERS:
            if not db.query(CustomerRow).filter(CustomerRow.customer_id == cid).first():
                db.add(
                    CustomerRow(
                        customer_id=cid,
                        display_alias=alias,
                        avg_30d_amount_inr=avg_amt,
                        is_simulated=True,
                    )
                )
        db.commit()
    finally:
        db.close()


def _seed_default_policy() -> None:
    """Populate default issuing-bank thresholds and Shadow Mode state if missing."""
    db = SessionLocal()
    try:
        if not db.query(BankPolicyRow).filter(BankPolicyRow.policy_id == "DEFAULT").first():
            db.add(
                BankPolicyRow(
                    policy_id="DEFAULT",
                    shadow_mode_enabled=False,
                    warn_threshold=45,
                    intervene_threshold=75,
                    updated_by="system_seed",
                    updated_at_utc=_utc_now(),
                )
            )
            db.commit()
    finally:
        db.close()


def init_db() -> None:
    """Create database tables and seed synthetic demo customer baselines and default policy."""
    Base.metadata.create_all(bind=engine)
    _seed_demo_customers()
    _seed_default_policy()


def get_db() -> Generator[Session, None, None]:
    """Yield a scoped SQLAlchemy database session for FastAPI dependency injection."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

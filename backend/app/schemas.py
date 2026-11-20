"""Strict Pydantic API contracts, auth schemas, and tri-state device signal enums."""

from datetime import datetime, timezone
from enum import Enum
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field, model_validator


class TriStateCall(str, Enum):
    ACTIVE = "ACTIVE"
    INACTIVE = "INACTIVE"
    UNKNOWN = "UNKNOWN"


class TriStateBool(str, Enum):
    TRUE = "TRUE"
    FALSE = "FALSE"
    UNKNOWN = "UNKNOWN"


class CallContentStatus(str, Enum):
    """Whether the call's content was actually checked. NOT_REPORTED means the client does not send it (old clients)."""
    NOT_REPORTED = "NOT_REPORTED"
    NOT_RUNNING = "NOT_RUNNING"   # call content checker was off or not consented
    NO_AUDIO = "NO_AUDIO"         # checker ran but heard nothing (mic blocked, speaker off)
    HEARD = "HEARD"               # checker heard the call


class CallVerdict(str, Enum):
    CLEAR = "CLEAR"
    SUSPICIOUS = "SUSPICIOUS"
    SCAM = "SCAM"


class DotFriRisk(str, Enum):
    NONE = "NONE"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"


class RiskLevel(str, Enum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"


class Recommendation(str, Enum):
    ALLOW = "ALLOW"
    WARN = "WARN"
    INTERVENE = "INTERVENE"


UserRoleLiteral = Literal["DEMO_USER", "ANALYST", "BANK_ADMIN"]


class TransactionCreate(BaseModel):
    transaction_id: str = Field(..., min_length=3, max_length=64)
    customer_id: str = Field(..., min_length=3, max_length=64)
    beneficiary_id: str = Field(..., min_length=3, max_length=64)
    amount: float = Field(..., gt=0)
    currency: str = Field(default="INR", max_length=8)
    idempotency_key: Optional[str] = Field(default=None, max_length=128)
    signal_source: str = Field(default="SIMULATED")


class SignalOnlyCreate(BaseModel):
    transaction_id: str = Field(..., min_length=3, max_length=64)
    call_state: TriStateCall = TriStateCall.UNKNOWN
    payment_started_during_call: TriStateBool = TriStateBool.UNKNOWN
    screen_share_or_remote_access: TriStateBool = TriStateBool.UNKNOWN
    signal_freshness_seconds: int = Field(default=0, ge=0)
    signal_source: str = Field(default="SIMULATED")


class SignalInput(BaseModel):
    transaction_id: str = Field(..., min_length=3, max_length=64)
    customer_id: str = Field(..., min_length=3, max_length=64)
    beneficiary_id: str = Field(..., min_length=3, max_length=64)
    amount: float = Field(..., gt=0)
    currency: str = Field(default="INR", max_length=8)
    idempotency_key: Optional[str] = Field(default=None, max_length=128)

    # Phone / device context (explicitly preserves UNKNOWN)
    call_state: TriStateCall = TriStateCall.UNKNOWN
    payment_started_during_call: TriStateBool = TriStateBool.UNKNOWN
    screen_share_or_remote_access: TriStateBool = TriStateBool.UNKNOWN
    signal_freshness_seconds: Optional[int] = Field(default=0, ge=0)

    # Call-content context from the customer's consented on-device checker (flags only, never audio or text)
    call_duration_seconds: int = Field(default=0, ge=0)
    call_content_status: CallContentStatus = CallContentStatus.NOT_REPORTED
    kekava_verdict: CallVerdict = CallVerdict.CLEAR
    kekava_pressure: bool = False
    seconds_since_scam_sign: Optional[int] = Field(default=None, ge=0)
    call_ended_seconds_ago: Optional[int] = Field(default=None, ge=0)

    # Bank EWS facts (filled in from the bank's early-warning feed when not sent)
    device_binding_age_hours: Optional[int] = Field(default=None, ge=0)
    sim_change_hours_ago: Optional[int] = Field(default=None, ge=0)
    caller_reported_scam: TriStateBool = TriStateBool.UNKNOWN

    # Bank-side context
    is_new_beneficiary: bool = False
    beneficiary_age_minutes: int = Field(default=10080, ge=0)
    otp_requested_during_call: bool = False
    recent_limit_change: bool = False
    attempts_last_10_minutes: int = Field(default=1, ge=0)

    # Behavioural & simulated ecosystem signal
    amount_deviation_score: float = Field(default=0.1, ge=0.0, le=1.0)
    simulated_dot_fri_risk: DotFriRisk = DotFriRisk.NONE
    signal_source: str = Field(default="SIMULATED")  # SIMULATED | ANDROID_COMPANION
    event_timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class ShapDriver(BaseModel):
    feature: str
    impact: float
    value: str


class RiskAssessmentResponse(BaseModel):
    transaction_id: str
    correlation_id: str
    risk_index: int = Field(..., ge=0, le=100)  # Policy index, NOT an uncalibrated probability
    risk_level: RiskLevel
    reason_codes: List[str]
    shap_drivers: List[ShapDriver]
    missing_or_stale_signals: List[str]
    model_version: str
    signal_coverage: float = Field(..., ge=0.0, le=1.0)
    recommendation: Recommendation
    decision_owner: str = "ISSUING_BANK"
    latency_ms: float
    is_simulated: bool = True
    shadow_mode_active: bool = False
    alert_id: Optional[str] = None
    case_id: Optional[str] = None
    cached_idempotent_replay: bool = False
    signal_board: List[Dict[str, Any]] = Field(default_factory=list)   # the 13 signals, each with source, status and score
    caller_assessment: Optional[Dict[str, Any]] = None                 # call content + bank signals together


class CaseCreateRequest(BaseModel):
    alert_id: str = Field(..., min_length=3, max_length=64)
    transaction_id: str = Field(..., min_length=3, max_length=64)
    notes: str = Field(default="", max_length=500)


class CaseUpdateRequest(BaseModel):
    status: str = Field(..., pattern="^(OPEN|IN_REVIEW|ESCALATED|CLOSED)$")
    notes: Optional[str] = Field(default=None, max_length=500)


class TriageRequest(BaseModel):
    language: str = Field(default="en", pattern="^(en|hi|ta|te|kn|ml|mr|bn)$")
    on_active_call_with_stranger: bool
    asked_for_otp_or_remote_app: bool
    pressured_or_threatened: bool
    customer_note: str = Field(default="", max_length=400)


class AssistantMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(..., min_length=1, max_length=2000)


class AssistantChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=1200)
    language: str = Field(default="auto", pattern="^(auto|en|hi|ta|te|kn|ml|mr|bn)$")
    history: List[AssistantMessage] = Field(default_factory=list)
    context_type: Optional[str] = Field(default=None, max_length=64)
    context_data: Optional[Dict[str, Any]] = None
    case_id: Optional[str] = Field(default=None, max_length=64)
    transaction_id: Optional[str] = Field(default=None, max_length=64)


class EmergencyContact(BaseModel):
    name: str
    channel: str
    purpose: str


class AssistantChatResponse(BaseModel):
    reply: str
    spoken_summary: str
    detected_language: str
    language_label: str
    speech_locale: str
    follow_up_questions: List[str]
    action_checklist: List[str]
    emergency_contacts: List[EmergencyContact]
    situation_stage: str
    scam_risk_assessment: str
    text_coercion_score: float
    cited_playbooks: List[Dict[str, str]]
    model_used: str
    guardrail_triggered: bool
    is_simulated_guidance: bool = True


class ExplainItemRequest(BaseModel):
    item_type: str = Field(..., min_length=2, max_length=64)
    item_label: str = Field(..., min_length=1, max_length=160)
    item_data: Dict[str, Any] = Field(default_factory=dict)
    user_question: Optional[str] = Field(default=None, max_length=600)
    language: str = Field(default="en", pattern="^(auto|en|hi|ta|te|kn|ml|mr|bn)$")


class FeedbackRequest(BaseModel):
    outcome_label: str = Field(..., pattern="^(CONFIRMED_SCAM|FALSE_POSITIVE|INCONCLUSIVE)$")
    scam_mo_tag: Optional[str] = Field(default=None, max_length=64)
    reviewer: str = Field(default="analyst_demo", max_length=64)
    notes: str = Field(default="", max_length=500)


class ProtectiveActionRequest(BaseModel):
    transaction_id: str
    case_id: Optional[str] = None
    action_type: str = Field(
        ...,
        pattern="^(MOCK_FREEZE_UPI|MOCK_DISABLE_CHANNEL|MOCK_VERIFIED_CALLBACK|MOCK_TRUSTED_CONTACT_ALERT|MOCK_BLOCK_CARD|MOCK_BLOCK_UPI|MOCK_UNBLOCK_UPI)$",
    )
    is_simulated: bool = True


class RegisterRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=128)
    password: str = Field(..., min_length=6, max_length=128)
    full_name: str = Field(..., min_length=2, max_length=128)
    organization: str = Field(default="Demo Issuing Bank", min_length=2, max_length=128)
    role: UserRoleLiteral = "DEMO_USER"


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=128)
    password: str = Field(..., min_length=1, max_length=128)


class DemoLoginRequest(BaseModel):
    role: UserRoleLiteral


class UserProfileResponse(BaseModel):
    user_id: str
    email: str
    full_name: str
    role: UserRoleLiteral
    organization: str
    auth_provider: str
    permissions: List[str]
    created_at_utc: Optional[str] = None


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in_minutes: int
    user: UserProfileResponse


class GcpIdentityVerifyRequest(BaseModel):
    id_token: str = Field(..., min_length=16)


class BankPolicyUpdateRequest(BaseModel):
    shadow_mode_enabled: Optional[bool] = None
    warn_threshold: Optional[int] = Field(default=None, ge=25, le=75)
    intervene_threshold: Optional[int] = Field(default=None, ge=55, le=95)

    @model_validator(mode="after")
    def validate_threshold_order(self) -> "BankPolicyUpdateRequest":
        """Ensure warn threshold remains strictly below intervene threshold when both supplied."""
        if (
            self.warn_threshold is not None
            and self.intervene_threshold is not None
            and self.warn_threshold >= self.intervene_threshold
        ):
            raise ValueError("warn_threshold must be strictly less than intervene_threshold")
        return self


class BankPolicyResponse(BaseModel):
    policy_id: str
    shadow_mode_enabled: bool
    warn_threshold: int
    intervene_threshold: int
    decision_owner: str = "ISSUING_BANK"
    updated_by: str
    updated_at_utc: Optional[str] = None


class ApkMetadataResponse(BaseModel):
    available: bool
    filename: str
    version: str
    package_id: str
    size_bytes: int
    size_mb: float
    sha256: Optional[str] = None
    download_path: str
    permissions: List[str]
    security_guarantees: List[str]

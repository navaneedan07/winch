"""WINCH PoC FastAPI Server routing sync risk scoring, auth/RBAC, admin policy, APK, and async Gemma 4 / RAG."""

import os
from typing import Dict, Optional

from fastapi import BackgroundTasks, Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse, Response, StreamingResponse
from sqlalchemy.orm import Session

from app.ai_copilot import WinchAICopilot
from app.auth import (
    authenticate_user,
    create_access_token,
    get_current_user,
    get_demo_user_by_role,
    get_optional_current_user,
    register_user_account,
    require_roles,
    seed_demo_users,
    serialize_user_profile,
)
from app.config import settings
from app import extras as winch_extras
from app.ews import apply_ews
from app.pubsub_service import AsyncEventPublisher
from app.risk_engine import WinchRiskEngine
from app.schemas import (
    ApkMetadataResponse,
    AssistantChatRequest,
    AssistantChatResponse,
    AuthResponse,
    BankPolicyResponse,
    BankPolicyUpdateRequest,
    CaseCreateRequest,
    CaseUpdateRequest,
    DemoLoginRequest,
    ExplainItemRequest,
    FeedbackRequest,
    GcpIdentityVerifyRequest,
    LoginRequest,
    ProtectiveActionRequest,
    RegisterRequest,
    RiskAssessmentResponse,
    SignalInput,
    SignalOnlyCreate,
    TransactionCreate,
    TriageRequest,
    UserProfileResponse,
)
from app.services import (
    build_case_facts,
    build_evidence_pack_payload,
    compute_analytics_overview,
    compute_apk_metadata,
    find_idempotent_assessment,
    get_active_bank_policy,
    persist_scored_transaction,
    record_analyst_feedback,
    record_mock_protective_action,
    resolve_apk_file_path,
    save_async_analyst_brief,
    serialize_alert_summary,
    serialize_case_detail,
    update_bank_policy,
)
from app.storage import (
    AlertRow,
    AuditLogRow,
    InvestigationCaseRow,
    RiskAssessmentRow,
    SignalEventRow,
    TransactionRow,
    UserRow,
    get_db,
    init_db,
)
from app.utils import (
    from_json_str,
    generate_prefixed_id,
    to_json_str,
    utc_now,
    write_audit_log,
)

init_db()
seed_demo_users()

cors_allow_list = (
    ["*"]
    if settings.cors_origins.strip() == "*"
    else [origin.strip() for origin in settings.cors_origins.split(",") if origin.strip()]
)

app = FastAPI(title=settings.app_name, version="1.1.0-poc")
app.include_router(winch_extras.router)
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_allow_list,
    allow_credentials=cors_allow_list != ["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

risk_engine = WinchRiskEngine()
ai_copilot = WinchAICopilot()
event_publisher = AsyncEventPublisher()


def process_async_alert_and_brief(
    transaction_id: str,
    case_id: str,
    alert_id: str,
    case_facts: Dict[str, object],
    correlation_id: str,
) -> None:
    """Run off the hot path: generate Gemma 4 brief, publish Pub/Sub, and store brief."""
    brief = ai_copilot.generate_analyst_brief(case_facts)
    event_publisher.publish_event(
        "ALERT_AND_CASE_CREATED",
        {
            "alert_id": alert_id,
            "case_id": case_id,
            "transaction_id": transaction_id,
            "brief": brief,
        },
    )
    save_async_analyst_brief(case_id=case_id, brief=brief, correlation_id=correlation_id)


@app.get("/health")
def health():
    """Return service liveness, active Gemma model target, ML load state, and APK readiness."""
    apk_meta = compute_apk_metadata()
    return {
        "status": "ok",
        "service": settings.app_name,
        "ai_provider": settings.ai_provider,
        "gemma_model": (
            settings.vertex_gemma_model
            if settings.ai_provider == "vertex"
            else settings.aistudio_gemma_model
        ),
        "ml_loaded": risk_engine.bundle is not None,
        "auth_enabled": True,
        "gcp_ready": True,
        "apk_available": apk_meta["available"],
        "is_simulated": True,
    }


@app.post("/api/v1/auth/register", response_model=AuthResponse)
def register(req: RegisterRequest, db: Session = Depends(get_db)):
    """Register a new WINCH console account and issue a signed JWT bearer token."""
    user = register_user_account(db, req)
    write_audit_log(
        db=db,
        actor=user.email,
        action=f"AUTH_REGISTER_{user.role}",
        resource=user.user_id,
        correlation_id=generate_prefixed_id("COR", length=10),
    )
    db.commit()
    token = create_access_token(user)
    return AuthResponse(
        access_token=token,
        expires_in_minutes=settings.jwt_expire_minutes,
        user=serialize_user_profile(user),
    )


@app.post("/api/v1/auth/login", response_model=AuthResponse)
def login(req: LoginRequest, db: Session = Depends(get_db)):
    """Authenticate an existing email/password account and issue a signed JWT."""
    user = authenticate_user(db, req.email, req.password)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid email or password")
    write_audit_log(
        db=db,
        actor=user.email,
        action="AUTH_LOGIN_PASSWORD",
        resource=user.user_id,
        correlation_id=generate_prefixed_id("COR", length=10),
    )
    db.commit()
    token = create_access_token(user)
    return AuthResponse(
        access_token=token,
        expires_in_minutes=settings.jwt_expire_minutes,
        user=serialize_user_profile(user),
    )


@app.post("/api/v1/auth/demo-login", response_model=AuthResponse)
def demo_login(req: DemoLoginRequest, db: Session = Depends(get_db)):
    """Issue a real signed JWT for a Buildathon persona (Analyst, Bank Admin, or Judge Sandbox)."""
    user = get_demo_user_by_role(db, req.role)
    write_audit_log(
        db=db,
        actor=user.email,
        action=f"AUTH_DEMO_LOGIN_{user.role}",
        resource=user.user_id,
        correlation_id=generate_prefixed_id("COR", length=10),
    )
    db.commit()
    token = create_access_token(user)
    return AuthResponse(
        access_token=token,
        expires_in_minutes=settings.jwt_expire_minutes,
        user=serialize_user_profile(user),
    )


@app.get("/api/v1/auth/me", response_model=UserProfileResponse)
def auth_me(current_user: UserRow = Depends(get_current_user)):
    """Return the authenticated caller's profile and RBAC capability permissions."""
    return serialize_user_profile(current_user)


@app.post("/api/v1/auth/gcp-identity-verify")
def verify_gcp_identity_token(req: GcpIdentityVerifyRequest):
    """Hook for verifying Google Identity Platform / Firebase ID tokens once configured on GCP."""
    if not settings.gcp_identity_project_id:
        raise HTTPException(
            status_code=501,
            detail=(
                "GCP Identity Platform is not yet configured in this local PoC "
                "(set GCP_IDENTITY_PROJECT_ID to enable federated Google Sign-In)."
            ),
        )
    return {
        "status": "hook_configured",
        "project_id": settings.gcp_identity_project_id,
        "token_preview": f"{req.id_token[:8]}...",
    }


@app.get("/api/v1/admin/policy", response_model=BankPolicyResponse)
def get_admin_policy(db: Session = Depends(get_db)):
    """Return the active issuing-bank thresholds and Shadow Mode toggle."""
    return get_active_bank_policy(db)


@app.patch("/api/v1/admin/policy", response_model=BankPolicyResponse)
def patch_admin_policy(
    req: BankPolicyUpdateRequest,
    db: Session = Depends(get_db),
    current_user: UserRow = Depends(require_roles("BANK_ADMIN")),
):
    """Update issuing-bank WARN/INTERVENE cutoffs or Shadow Mode (BANK_ADMIN only)."""
    try:
        return update_bank_policy(db, req, actor_email=current_user.email)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.get("/api/v1/admin/users")
def list_admin_users(
    db: Session = Depends(get_db),
    current_user: UserRow = Depends(require_roles("BANK_ADMIN")),
):
    """List registered console accounts and RBAC roles (BANK_ADMIN only)."""
    _ = current_user
    users = db.query(UserRow).order_by(UserRow.created_at_utc.desc()).all()
    return [serialize_user_profile(u) for u in users]


@app.get("/api/v1/downloads/apk/metadata", response_model=ApkMetadataResponse)
def get_apk_metadata():
    """Return download availability, SHA-256 digest, size, and privacy guarantees for the APK."""
    return compute_apk_metadata()


def _resolve_apk_or_404() -> str:
    """Resolve the bundled APK path or raise HTTP 404 if missing."""
    apk_path = resolve_apk_file_path()
    if not os.path.isfile(apk_path):
        raise HTTPException(
            status_code=404,
            detail="Android Companion APK not bundled yet. Build app-debug.apk and sync to backend/assets/.",
        )
    return apk_path


def _iter_apk_chunks(path: str, chunk_size: int = 65536):
    """Stream APK binary bytes incrementally so Cloud Run transfers remain chunked."""
    with open(path, "rb") as handle:
        while True:
            chunk = handle.read(chunk_size)
            if not chunk:
                break
            yield chunk


@app.head("/api/v1/downloads/winch-companion.apk")
def head_companion_apk():
    """Return package headers and byte size for APK preflight checks without buffering."""
    public_url = settings.gcp_apk_public_url.strip()
    if public_url:
        return RedirectResponse(url=public_url, status_code=302)
    apk_path = _resolve_apk_or_404()
    return Response(
        status_code=200,
        media_type="application/vnd.android.package-archive",
        headers={
            "Content-Disposition": 'attachment; filename="winch-companion-poc.apk"',
            "Content-Length": str(os.path.getsize(apk_path)),
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "public, max-age=300",
        },
    )


@app.get("/api/v1/downloads/winch-companion.apk")
def download_companion_apk():
    """Stream the compiled Android Companion PoC APK with chunked transfer encoding."""
    public_url = settings.gcp_apk_public_url.strip()
    if public_url:
        return RedirectResponse(url=public_url, status_code=302)
    apk_path = _resolve_apk_or_404()
    return StreamingResponse(
        _iter_apk_chunks(apk_path),
        media_type="application/vnd.android.package-archive",
        headers={
            "Content-Disposition": 'attachment; filename="winch-companion-poc.apk"',
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "public, max-age=300",
        },
    )


@app.post("/api/v1/risk/score", response_model=RiskAssessmentResponse)
def score_transaction(
    payload: SignalInput,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: Optional[UserRow] = Depends(get_optional_current_user),
):
    """Evaluate transaction & contextual signals synchronously (<50ms) and enqueue async brief."""
    cached = find_idempotent_assessment(db, payload.idempotency_key)
    if cached is not None:
        return cached

    payload = apply_ews(payload)   # the bank's own early-warning facts join the payment here
    policy = get_active_bank_policy(db)
    correlation_id = generate_prefixed_id("COR", length=10)
    result = risk_engine.score(
        payload,
        correlation_id=correlation_id,
        warn_threshold=policy["warn_threshold"],
        intervene_threshold=policy["intervene_threshold"],
        shadow_mode_enabled=policy["shadow_mode_enabled"],
    )

    actor_label = current_user.email if current_user else "risk_engine_sync"
    alert_id, case_id = persist_scored_transaction(
        db=db,
        payload=payload,
        result=result,
        correlation_id=correlation_id,
        actor=actor_label,
    )
    db.commit()

    if case_id and alert_id:
        facts = build_case_facts(payload, result)
        background_tasks.add_task(
            process_async_alert_and_brief,
            payload.transaction_id,
            case_id,
            alert_id,
            facts,
            correlation_id,
        )

    return result


@app.post("/api/v1/transactions")
def create_transaction(req: TransactionCreate, db: Session = Depends(get_db)):
    """Create a simulated transaction record with idempotency support."""
    if req.idempotency_key:
        existing = (
            db.query(TransactionRow)
            .filter(TransactionRow.idempotency_key == req.idempotency_key)
            .first()
        )
        if existing:
            return {
                "transaction_id": existing.transaction_id,
                "status": existing.status,
                "cached_idempotent_replay": True,
                "is_simulated": True,
            }

    if db.query(TransactionRow).filter(TransactionRow.transaction_id == req.transaction_id).first():
        raise HTTPException(status_code=409, detail="Transaction ID already exists")

    row = TransactionRow(
        transaction_id=req.transaction_id,
        customer_id=req.customer_id,
        beneficiary_id=req.beneficiary_id,
        amount=req.amount,
        currency=req.currency,
        idempotency_key=req.idempotency_key,
        status="CREATED",
        signal_source=req.signal_source,
    )
    db.add(row)
    write_audit_log(
        db=db,
        actor="api_ingest",
        action="TRANSACTION_CREATED",
        resource=req.transaction_id,
        correlation_id=generate_prefixed_id("COR", length=10),
    )
    db.commit()
    return {
        "transaction_id": row.transaction_id,
        "status": row.status,
        "cached_idempotent_replay": False,
        "is_simulated": True,
    }


@app.get("/api/v1/transactions")
def list_transactions(limit: int = 30, db: Session = Depends(get_db)):
    """List recent immutable risk assessment snapshots."""
    rows = db.query(RiskAssessmentRow).order_by(RiskAssessmentRow.id.desc()).limit(limit).all()
    return [from_json_str(r.full_response_json, {}) for r in rows]


@app.post("/api/v1/signals")
def ingest_signal(sig: SignalOnlyCreate, db: Session = Depends(get_db)):
    """Record standalone tri-state device signals without forcing missing states to False."""
    correlation_id = generate_prefixed_id("COR", length=10)
    row = SignalEventRow(
        transaction_id=sig.transaction_id,
        correlation_id=correlation_id,
        raw_payload_json=sig.model_dump_json(),
        freshness_seconds=sig.signal_freshness_seconds,
        signal_source=sig.signal_source,
    )
    db.add(row)
    write_audit_log(
        db=db,
        actor="signal_ingest",
        action="SIGNAL_RECORDED",
        resource=sig.transaction_id,
        correlation_id=correlation_id,
    )
    db.commit()
    return {
        "signal_event_id": row.id,
        "transaction_id": sig.transaction_id,
        "correlation_id": correlation_id,
        "call_state": sig.call_state.value,
        "is_simulated": True,
    }


@app.get("/api/v1/alerts")
def list_alerts(limit: int = 30, db: Session = Depends(get_db)):
    """List recent medium/high risk alerts enriched with case summaries."""
    alerts = db.query(AlertRow).order_by(AlertRow.created_at_utc.desc()).limit(limit).all()
    return [serialize_alert_summary(db, alert) for alert in alerts]


@app.get("/api/v1/cases")
def list_cases(limit: int = 30, db: Session = Depends(get_db)):
    """List recent fraud investigation cases."""
    cases = (
        db.query(InvestigationCaseRow)
        .order_by(InvestigationCaseRow.created_at_utc.desc())
        .limit(limit)
        .all()
    )
    return [
        {
            "case_id": c.case_id,
            "alert_id": c.alert_id,
            "transaction_id": c.transaction_id,
            "status": c.status,
            "notes": c.notes,
            "analyst_brief": from_json_str(c.analyst_brief_json),
            "created_at_utc": c.created_at_utc,
            "updated_at_utc": c.updated_at_utc,
        }
        for c in cases
    ]


@app.post("/api/v1/cases")
def create_case(req: CaseCreateRequest, db: Session = Depends(get_db)):
    """Open a new investigation case manually for an existing alert."""
    case_id = generate_prefixed_id("CAS")
    row = InvestigationCaseRow(
        case_id=case_id,
        alert_id=req.alert_id,
        transaction_id=req.transaction_id,
        notes=req.notes,
    )
    db.add(row)
    write_audit_log(
        db=db,
        actor="analyst_console",
        action="CASE_CREATED",
        resource=case_id,
        correlation_id=generate_prefixed_id("COR", length=10),
    )
    db.commit()
    return {"case_id": case_id, "status": row.status}


@app.get("/api/v1/cases/{case_id}")
def get_case(case_id: str, db: Session = Depends(get_db)):
    """Retrieve a single investigation case with SHAP drivers and Gemma brief."""
    case = db.query(InvestigationCaseRow).filter(InvestigationCaseRow.case_id == case_id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    return serialize_case_detail(db, case)


@app.patch("/api/v1/cases/{case_id}")
def update_case(
    case_id: str,
    req: CaseUpdateRequest,
    db: Session = Depends(get_db),
    current_user: Optional[UserRow] = Depends(get_optional_current_user),
):
    """Update investigation case workflow status and analyst notes."""
    case = db.query(InvestigationCaseRow).filter(InvestigationCaseRow.case_id == case_id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    case.status = req.status
    if req.notes is not None:
        case.notes = req.notes
    case.updated_at_utc = utc_now()
    write_audit_log(
        db=db,
        actor=current_user.email if current_user else "analyst_console",
        action=f"CASE_UPDATED_{req.status}",
        resource=case_id,
        correlation_id=generate_prefixed_id("COR", length=10),
    )
    db.commit()
    return {"case_id": case.case_id, "status": case.status, "notes": case.notes}


@app.post("/api/v1/cases/{case_id}/triage")
def run_customer_triage(case_id: str, triage: TriageRequest, db: Session = Depends(get_db)):
    """Execute customer-initiated pan-India post-pause safety triage."""
    case = db.query(InvestigationCaseRow).filter(InvestigationCaseRow.case_id == case_id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    txn = db.query(TransactionRow).filter(TransactionRow.transaction_id == case.transaction_id).first()
    guidance = ai_copilot.generate_customer_triage({"amount": txn.amount if txn else 0}, triage)
    case.triage_result_json = to_json_str({"inputs": triage.model_dump(), "guidance": guidance})
    case.updated_at_utc = utc_now()
    write_audit_log(
        db=db,
        actor="customer_triage",
        action=f"TRIAGE_{triage.language.upper()}",
        resource=case_id,
        correlation_id=generate_prefixed_id("COR", length=10),
    )
    db.commit()
    return guidance


@app.get("/api/v1/assistant/languages")
def list_supported_indian_languages():
    """Return metadata, native labels, and BCP-47 speech locales for all 8 supported languages."""
    return {"languages": ai_copilot.supported_languages()}


@app.post("/api/v1/assistant/chat", response_model=AssistantChatResponse)
def assistant_guardian_chat(
    req: AssistantChatRequest,
    db: Session = Depends(get_db),
    current_user: Optional[UserRow] = Depends(get_optional_current_user),
):
    """Run an opt-in multi-turn Gemma 4 conversation for prevention, recovery, or question answering."""
    enriched_context = dict(req.context_data or {})
    if req.transaction_id and "transaction_id" not in enriched_context:
        ra = (
            db.query(RiskAssessmentRow)
            .filter(RiskAssessmentRow.transaction_id == req.transaction_id)
            .order_by(RiskAssessmentRow.id.desc())
            .first()
        )
        if ra:
            enriched_context.update(from_json_str(ra.full_response_json, {}))
    elif req.case_id and not enriched_context:
        case = db.query(InvestigationCaseRow).filter(InvestigationCaseRow.case_id == req.case_id).first()
        if case:
            detail = serialize_case_detail(db, case)
            enriched_context.update(detail)

    effective_req = (
        req.model_copy(update={"context_data": enriched_context}) if enriched_context else req
    )
    result = ai_copilot.chat_with_guardian(effective_req)
    write_audit_log(
        db=db,
        actor=current_user.email if current_user else "customer_guardian_chat",
        action=f"GUARDIAN_CHAT_{result['detected_language'].upper()}",
        resource=req.transaction_id or req.case_id or "GENERAL",
        correlation_id=generate_prefixed_id("COR", length=10),
    )
    db.commit()
    return result


@app.post("/api/v1/assistant/explain-item", response_model=AssistantChatResponse)
def assistant_explain_item(
    req: ExplainItemRequest,
    db: Session = Depends(get_db),
    current_user: Optional[UserRow] = Depends(get_optional_current_user),
):
    """Explain any clicked transaction, beneficiary, device signal, or SHAP metric via Gemma 4."""
    result = ai_copilot.explain_visual_item(req)
    write_audit_log(
        db=db,
        actor=current_user.email if current_user else "customer_guardian_explain",
        action=f"GUARDIAN_EXPLAIN_{req.item_type.upper()}",
        resource=req.item_label[:60],
        correlation_id=generate_prefixed_id("COR", length=10),
    )
    db.commit()
    return result


@app.get("/api/v1/cases/{case_id}/evidence-pack")
def get_evidence_pack(case_id: str, db: Session = Depends(get_db)):
    """Generate a simulated 1930 / cybercrime.gov.in evidence summary document."""
    case = db.query(InvestigationCaseRow).filter(InvestigationCaseRow.case_id == case_id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    return build_evidence_pack_payload(db, case)


@app.post("/api/v1/cases/{case_id}/feedback")
def submit_feedback(
    case_id: str,
    fb: FeedbackRequest,
    db: Session = Depends(get_db),
    current_user: Optional[UserRow] = Depends(get_optional_current_user),
):
    """Save analyst ground-truth outcome into the isolated analyst_feedback table."""
    case = db.query(InvestigationCaseRow).filter(InvestigationCaseRow.case_id == case_id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    if current_user and fb.reviewer == "analyst_demo":
        fb = fb.model_copy(update={"reviewer": current_user.email})
    return record_analyst_feedback(db, case, fb)


@app.post("/api/v1/protective-actions")
def record_protective_action(req: ProtectiveActionRequest, db: Session = Depends(get_db)):
    """Record a simulated customer or analyst protective action."""
    return record_mock_protective_action(db, req)


@app.get("/api/v1/analytics/overview")
def analytics_overview(db: Session = Depends(get_db)):
    """Return aggregate counts across evaluated transactions and analyst feedback."""
    return compute_analytics_overview(db)


@app.get("/api/v1/evaluation")
def get_ml_evaluation():
    """Return offline customer-disjoint ML benchmark, calibration curve, and provenance."""
    metrics_path = os.path.join(os.path.dirname(__file__), "..", "ml", "artifacts", "metrics.json")
    if not os.path.exists(metrics_path):
        raise HTTPException(status_code=404, detail="Run ml/train_and_evaluate.py first")
    return from_json_str(open(metrics_path, encoding="utf-8").read(), {})


@app.get("/api/v1/audit-logs")
def list_audit_logs(limit: int = 50, db: Session = Depends(get_db)):
    """List recent immutable audit log entries."""
    rows = db.query(AuditLogRow).order_by(AuditLogRow.id.desc()).limit(limit).all()
    return [
        {
            "id": r.id,
            "actor": r.actor,
            "action": r.action,
            "resource": r.resource,
            "correlation_id": r.correlation_id,
            "created_at_utc": r.created_at_utc,
        }
        for r in rows
    ]

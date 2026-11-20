"""JWT authentication, bcrypt password hashing, RBAC dependencies, and demo user seeding."""

from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

import bcrypt
import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.config import settings
from app.schemas import RegisterRequest, UserProfileResponse, UserRoleLiteral
from app.storage import SessionLocal, UserRow, get_db
from app.utils import generate_prefixed_id, utc_now

_bearer_scheme = HTTPBearer(auto_error=False)

ROLE_PERMISSIONS: Dict[str, List[str]] = {
    "DEMO_USER": [
        "view:warroom",
        "score:transactions",
        "triage:self",
        "download:apk",
        "view:evaluation",
    ],
    "ANALYST": [
        "view:warroom",
        "score:transactions",
        "triage:self",
        "view:alerts",
        "label:feedback",
        "export:evidence_pack",
        "download:apk",
        "view:evaluation",
    ],
    "BANK_ADMIN": [
        "view:warroom",
        "score:transactions",
        "triage:self",
        "view:alerts",
        "label:feedback",
        "export:evidence_pack",
        "manage:policy",
        "manage:shadow_mode",
        "view:audit_logs",
        "view:users",
        "download:apk",
        "view:evaluation",
    ],
}

DEMO_ACCOUNTS = (
    {
        "user_id": "USR-ANALYST-01",
        "email": "analyst@winch.bank",
        "full_name": "Priya Nair — Senior Fraud Analyst",
        "role": "ANALYST",
        "organization": "Demo Issuing Bank",
        "password": "WinchAnalyst2026!",
    },
    {
        "user_id": "USR-ADMIN-01",
        "email": "admin@winch.bank",
        "full_name": "Vikram Menon — Head of Risk Policy",
        "role": "BANK_ADMIN",
        "organization": "Demo Issuing Bank",
        "password": "WinchAdmin2026!",
    },
    {
        "user_id": "USR-JUDGE-01",
        "email": "judge@winch.demo",
        "full_name": "Buildathon Judge — Sandbox",
        "role": "DEMO_USER",
        "organization": "Startup Buildathon Jury",
        "password": "WinchDemo2026!",
    },
)


def hash_password(plain_password: str) -> str:
    """Hash a plaintext password using bcrypt with a fresh per-user salt."""
    salt = bcrypt.gensalt(rounds=10)
    return bcrypt.hashpw(plain_password.encode("utf-8"), salt).decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plaintext password against a stored bcrypt hash."""
    if not plain_password or not hashed_password:
        return False
    try:
        return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))
    except Exception:
        return False


def get_role_permissions(role: str) -> List[str]:
    """Return explicit capability permissions associated with an RBAC role."""
    return list(ROLE_PERMISSIONS.get(role, ROLE_PERMISSIONS["DEMO_USER"]))


def serialize_user_profile(user: UserRow) -> UserProfileResponse:
    """Serialize a ``UserRow`` ORM instance into a safe response profile without password hash."""
    role_val: UserRoleLiteral = (
        user.role if user.role in ("DEMO_USER", "ANALYST", "BANK_ADMIN") else "DEMO_USER"
    )
    return UserProfileResponse(
        user_id=user.user_id,
        email=user.email,
        full_name=user.full_name,
        role=role_val,
        organization=user.organization,
        auth_provider=user.auth_provider,
        permissions=get_role_permissions(role_val),
        created_at_utc=user.created_at_utc.isoformat() if user.created_at_utc else None,
    )


def create_access_token(user: UserRow, expires_minutes: Optional[int] = None) -> str:
    """Sign an HS256 JWT access token carrying user ID, email, and RBAC role claims."""
    ttl = expires_minutes or settings.jwt_expire_minutes
    now = datetime.now(timezone.utc)
    payload = {
        "sub": user.user_id,
        "email": user.email,
        "role": user.role,
        "full_name": user.full_name,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=ttl)).timestamp()),
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def decode_access_token(token: str) -> Dict[str, Any]:
    """Decode and validate an incoming JWT bearer token."""
    return jwt.decode(token, settings.jwt_secret, algorithms=[settings.jwt_algorithm])


def seed_demo_users(db: Optional[Session] = None) -> None:
    """Ensure the three default persona accounts exist in the database."""
    own_session = db is None
    session = db or SessionLocal()
    try:
        for acct in DEMO_ACCOUNTS:
            existing = session.query(UserRow).filter(UserRow.email == acct["email"]).first()
            if not existing:
                session.add(
                    UserRow(
                        user_id=acct["user_id"],
                        email=acct["email"],
                        full_name=acct["full_name"],
                        role=acct["role"],
                        organization=acct["organization"],
                        password_hash=hash_password(acct["password"]),
                        auth_provider="local_jwt",
                        is_active=True,
                        created_at_utc=utc_now(),
                    )
                )
        session.commit()
    finally:
        if own_session:
            session.close()


def authenticate_user(db: Session, email: str, password: str) -> Optional[UserRow]:
    """Verify email/password credentials and return the active user row when valid."""
    normalized = email.strip().lower()
    user = db.query(UserRow).filter(UserRow.email == normalized).first()
    if not user or not user.is_active:
        return None
    if not verify_password(password, user.password_hash):
        return None
    return user


def register_user_account(db: Session, req: RegisterRequest) -> UserRow:
    """Create a new user account with salted bcrypt credentials."""
    normalized = req.email.strip().lower()
    if db.query(UserRow).filter(UserRow.email == normalized).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )
    row = UserRow(
        user_id=generate_prefixed_id("USR"),
        email=normalized,
        full_name=req.full_name.strip(),
        role=req.role,
        organization=req.organization.strip(),
        password_hash=hash_password(req.password),
        auth_provider="local_jwt",
        is_active=True,
        created_at_utc=utc_now(),
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def get_demo_user_by_role(db: Session, role: str) -> UserRow:
    """Fetch (and seed if absent) the canonical Buildathon demo user for a requested role."""
    user = db.query(UserRow).filter(UserRow.role == role, UserRow.is_active.is_(True)).first()
    if not user:
        seed_demo_users(db)
        user = db.query(UserRow).filter(UserRow.role == role, UserRow.is_active.is_(True)).first()
    if not user:
        raise HTTPException(status_code=404, detail=f"No demo account configured for role {role}")
    return user


def get_optional_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(_bearer_scheme),
    db: Session = Depends(get_db),
) -> Optional[UserRow]:
    """Resolve optional JWT bearer credentials without blocking unauthenticated callers."""
    if credentials is None or not credentials.credentials:
        return None
    try:
        claims = decode_access_token(credentials.credentials)
        user_id = claims.get("sub")
        if not user_id:
            return None
        user = db.query(UserRow).filter(UserRow.user_id == user_id).first()
        return user if user and user.is_active else None
    except Exception:
        return None


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(_bearer_scheme),
    db: Session = Depends(get_db),
) -> UserRow:
    """Require a valid JWT bearer token and return the authenticated active user."""
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication token required",
            headers={"WWW-Authenticate": "Bearer"},
        )
    try:
        claims = decode_access_token(credentials.credentials)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid or expired token: {exc}",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc

    user_id = claims.get("sub")
    user = db.query(UserRow).filter(UserRow.user_id == user_id).first()
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User session no longer active",
        )
    return user


def require_roles(*allowed_roles: str):
    """Build a FastAPI dependency enforcing role-based access control."""

    def _dependency(current_user: UserRow = Depends(get_current_user)) -> UserRow:
        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=(
                    f"Role '{current_user.role}' lacks permission. "
                    f"Required: {', '.join(allowed_roles)}"
                ),
            )
        return current_user

    return _dependency

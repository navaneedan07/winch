"""Shared utility functions for time, IDs, JSON serialization, and audit trails."""

import json
import uuid
from datetime import datetime, timezone
from typing import Any, Optional

from sqlalchemy.orm import Session

from app.storage import AuditLogRow


def utc_now() -> datetime:
    """Return the current timezone-aware UTC timestamp."""
    return datetime.now(timezone.utc)


def generate_prefixed_id(prefix: str, length: int = 8) -> str:
    """Generate a short uppercase identifier with a domain prefix.

    Args:
        prefix: Identifier prefix such as ``COR``, ``ALT``, or ``CAS``.
        length: Number of hexadecimal suffix characters.

    Returns:
        Formatted ID string like ``CAS-A1B2C3D4``.
    """
    return f"{prefix}-{uuid.uuid4().hex[:length].upper()}"


def to_json_str(payload: Any) -> str:
    """Serialize any JSON-compatible object preserving UTF-8 characters.

    Args:
        payload: Dict, list, or primitive structure to serialize.

    Returns:
        JSON string encoded without escaping non-ASCII characters (e.g. Hindi).
    """
    return json.dumps(payload, ensure_ascii=False)


def from_json_str(raw: Optional[str], default: Any = None) -> Any:
    """Safely deserialize a JSON string or return a fallback default.

    Args:
        raw: Serialized JSON string or ``None``.
        default: Fallback value returned when ``raw`` is empty or invalid.

    Returns:
        Parsed Python value or ``default``.
    """
    if not raw:
        return default
    try:
        return json.loads(raw)
    except Exception:
        return default


def write_audit_log(
    db: Session,
    actor: str,
    action: str,
    resource: str,
    correlation_id: str,
    created_at: Optional[datetime] = None,
) -> AuditLogRow:
    """Append an immutable audit log record to the active SQLAlchemy session.

    Args:
        db: Active database session.
        actor: Component or user identity performing the action.
        action: Normalized uppercase action name.
        resource: Target transaction, case, or entity identifier.
        correlation_id: Trace identifier linking related events.
        created_at: Optional UTC timestamp override for deterministic seeding.

    Returns:
        The newly added ``AuditLogRow`` ORM instance.
    """
    entry = AuditLogRow(
        actor=actor,
        action=action,
        resource=resource,
        correlation_id=correlation_id,
        created_at_utc=created_at or utc_now(),
    )
    db.add(entry)
    return entry

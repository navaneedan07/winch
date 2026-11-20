"""Simulated bank Early Warning System (EWS) feed.

In production the issuing bank's own systems supply these facts (device binding, SIM events, limit changes).
Here they live in memory with safe defaults, and a PUT lets a demo change them. The risk engine looks them up by
customer, so the phone app cannot forge them.
"""

from typing import Any, Dict

from app.schemas import SignalInput

_DEFAULT: Dict[str, Any] = {
    "device_binding_age_hours": 24 * 400,   # device registered over a year ago
    "sim_change_hours_ago": None,           # no recent SIM swap or port
    "recent_limit_change": False,           # no limit increase or security reset recently
}
_ALLOWED = set(_DEFAULT)
_STORE: Dict[str, Dict[str, Any]] = {}


def get_ews(customer_id: str) -> Dict[str, Any]:
    facts = dict(_DEFAULT)
    facts.update(_STORE.get(customer_id, {}))
    return facts


def set_ews(customer_id: str, updates: Dict[str, Any]) -> Dict[str, Any]:
    clean = {k: v for k, v in updates.items() if k in _ALLOWED}
    _STORE.setdefault(customer_id, {}).update(clean)
    return get_ews(customer_id)


def reset_ews(customer_id: str) -> Dict[str, Any]:
    _STORE.pop(customer_id, None)
    return get_ews(customer_id)


def apply_ews(sig: SignalInput) -> SignalInput:
    """Fill the signal payload with the bank's own EWS facts. The bank's facts win over anything the app sent."""
    facts = get_ews(sig.customer_id)
    update: Dict[str, Any] = {"device_binding_age_hours": facts["device_binding_age_hours"]}
    if facts["sim_change_hours_ago"] is not None:
        update["sim_change_hours_ago"] = facts["sim_change_hours_ago"]
    if facts["recent_limit_change"]:
        update["recent_limit_change"] = True
    return sig.model_copy(update=update)

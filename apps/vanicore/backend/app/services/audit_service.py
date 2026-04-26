from sqlalchemy.orm import Session

from app.models.audit_log import AuditLog


class AuditValidationError(Exception):
    pass


def log_audit_event(
    db: Session,
    *,
    actor_user_id: str | None = None,
    action: str,
    resource_type: str | None = None,
    resource_id: str | None = None,
    metadata: dict | None = None,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> AuditLog:
    normalized_action = (action or "").strip()
    if not normalized_action:
        raise AuditValidationError("action is required")

    log = AuditLog(
        actor_user_id=actor_user_id,
        action=normalized_action,
        resource_type=(resource_type or "").strip() or None,
        resource_id=(resource_id or "").strip() or None,
        metadata_json=metadata,
        ip_address=(ip_address or "").strip() or None,
        user_agent=(user_agent or "").strip() or None,
    )
    db.add(log)
    return log

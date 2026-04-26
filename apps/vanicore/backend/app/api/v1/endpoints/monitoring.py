from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.api.deps.auth import require_roles
from app.db.session import get_db
from app.models.user import GlobalRole, User
from app.services.audit_service import log_audit_event
from app.services.monitoring_service import get_system_metrics


router = APIRouter(prefix="/monitoring", tags=["monitoring"])


@router.get("/system")
def get_system_monitoring(
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles(GlobalRole.super_admin, GlobalRole.admin)
    ),
):
    try:
        log_audit_event(
            db,
            actor_user_id=current_user.id,
            action="monitoring_system_viewed",
            resource_type="monitoring",
            resource_id="system",
            ip_address=request.client.host if request.client else None,
            user_agent=request.headers.get("user-agent"),
        )
        db.commit()
    except Exception as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to record monitoring audit event",
        ) from exc

    return get_system_metrics()

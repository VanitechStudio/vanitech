from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.api.deps.auth import require_roles
from app.db.session import get_db
from app.models.user import GlobalRole, User
from app.services.connector_execution_service import (
    ConnectorExecutionNotFoundError,
    ConnectorExecutionValidationError,
    run_tenant_health_check,
)


router = APIRouter(tags=["connector-execution"])


@router.post("/tenants/{tenant_id}/connector/health-check")
def tenant_connector_health_check(
    tenant_id: str,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles(GlobalRole.super_admin, GlobalRole.admin)
    ),
):
    try:
        return run_tenant_health_check(
            db,
            tenant_id,
            actor_user_id=current_user.id,
            ip_address=request.client.host if request.client else None,
            user_agent=request.headers.get("user-agent"),
        )
    except ConnectorExecutionNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ConnectorExecutionValidationError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.api.deps.auth import require_roles
from app.db.session import get_db
from app.models.user import GlobalRole, User
from app.schemas.command import CommandResponse, CommandStatusResponse
from app.services.audit_service import log_audit_event
from app.services.command_service import (
    MISSING_TARGET_MESSAGE,
    SERVICE_NAME,
    CommandExecutionError,
    ManagedTargetNotFoundError,
    get_service_status,
    restart_backend,
)


router = APIRouter(prefix="/command", tags=["command"])


def _client_ip(request: Request) -> str | None:
    return request.client.host if request.client else None


def _user_agent(request: Request) -> str | None:
    return request.headers.get("user-agent")


def _audit_command(
    db: Session,
    *,
    current_user: User,
    request: Request,
    action: str,
    command_name: str,
    metadata: dict | None = None,
) -> None:
    log_audit_event(
        db,
        actor_user_id=current_user.id,
        action=action,
        resource_type="command",
        resource_id=command_name,
        metadata=metadata,
        ip_address=_client_ip(request),
        user_agent=_user_agent(request),
    )
    db.commit()


@router.post("/restart-backend", response_model=CommandResponse)
def restart_backend_command(
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(GlobalRole.super_admin)),
) -> CommandResponse:
    command_name = "restart-backend"

    try:
        restart_result = restart_backend()
    except ManagedTargetNotFoundError as exc:
        try:
            _audit_command(
                db,
                current_user=current_user,
                request=request,
                action="command_failed",
                command_name=command_name,
                metadata={
                    "service": SERVICE_NAME,
                    "reason": "target_not_found",
                },
            )
        except Exception:
            db.rollback()

        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=MISSING_TARGET_MESSAGE,
        ) from exc
    except CommandExecutionError as exc:
        try:
            _audit_command(
                db,
                current_user=current_user,
                request=request,
                action="command_failed",
                command_name=command_name,
                metadata={
                    "service": SERVICE_NAME,
                    "reason": "execution_failed",
                },
            )
        except Exception:
            db.rollback()

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to restart backend",
        ) from exc

    try:
        _audit_command(
            db,
            current_user=current_user,
            request=request,
            action="command_executed",
            command_name=command_name,
            metadata={
                "service": SERVICE_NAME,
                "runtime": restart_result["runtime"],
                "target": restart_result["target"],
            },
        )
    except Exception:
        db.rollback()

    return CommandResponse(status="success", message="Backend restarted")


@router.get("/status", response_model=CommandStatusResponse)
def command_status(
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(GlobalRole.super_admin)),
) -> CommandStatusResponse:
    command_name = "status"

    try:
        service_status = get_service_status()
    except CommandExecutionError as exc:
        try:
            _audit_command(
                db,
                current_user=current_user,
                request=request,
                action="command_failed",
                command_name=command_name,
                metadata={
                    "service": SERVICE_NAME,
                    "reason": "status_failed",
                },
            )
        except Exception:
            db.rollback()

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to get service status",
        ) from exc

    try:
        _audit_command(
            db,
            current_user=current_user,
            request=request,
            action="command_executed",
            command_name=command_name,
            metadata={
                "service": SERVICE_NAME,
                "runtime": service_status.get("runtime"),
                "service_status": service_status.get("status"),
            },
        )
    except Exception:
        db.rollback()

    return CommandStatusResponse(**service_status)

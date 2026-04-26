import logging

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.api.deps.auth import require_roles
from app.db.session import get_db
from app.models.tenant import TenantProvisionStatus
from app.models.user import GlobalRole, User
from app.schemas.tenant import TenantCreate, TenantRead
from app.services.orchestration_service import (
    OrchestrationNotFoundError,
    OrchestrationTransitionError,
    OrchestrationValidationError,
    provision_tenant_flow,
)
from app.services.tenant_service import (
    TenantConflictError,
    TenantNotFoundError,
    TenantTransitionError,
    TenantValidationError,
    create_tenant as create_tenant_service,
    delete_tenant as delete_tenant_service,
    fail_provisioning as fail_provisioning_service,
    get_all_tenants,
    get_tenant_by_id,
    start_provisioning as start_provisioning_service,
)


router = APIRouter(prefix="/tenants", tags=["tenants"])
logger = logging.getLogger(__name__)


@router.post("", response_model=TenantRead, status_code=status.HTTP_201_CREATED)
def create_tenant(
    payload: TenantCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles(GlobalRole.super_admin, GlobalRole.admin)
    ),
):
    try:
        return create_tenant_service(
            db,
            payload,
            actor_user_id=current_user.id,
            ip_address=request.client.host if request.client else None,
            user_agent=request.headers.get("user-agent"),
        )
    except TenantValidationError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except TenantConflictError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc


@router.get("", response_model=list[TenantRead])
def list_tenants(
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles(GlobalRole.super_admin, GlobalRole.admin)
    ),
):
    del current_user
    return get_all_tenants(db)


@router.get("/{tenant_id}", response_model=TenantRead)
def get_tenant(
    tenant_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles(GlobalRole.super_admin, GlobalRole.admin)
    ),
):
    del current_user
    try:
        return get_tenant_by_id(db, tenant_id)
    except TenantNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except TenantValidationError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.post("/{tenant_id}/provision")
def provision_tenant(
    tenant_id: str,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles(GlobalRole.super_admin, GlobalRole.admin)
    ),
):
    try:
        response = provision_tenant_flow(
            db,
            tenant_id,
            actor_user_id=current_user.id,
            ip_address=request.client.host if request.client else None,
            user_agent=request.headers.get("user-agent"),
        )
        if str(response.get("status", "")).lower() == "failed":
            detail = str(response.get("message") or "Tenant provisioning failed.").strip()
            logger.warning(
                "tenant_provision_request step=failed tenant_id=%s product_id=%s product_code=%s connector_type=%s detail=%s",
                response.get("tenant_id") or tenant_id,
                response.get("product_id"),
                response.get("product_code"),
                response.get("connector_type"),
                detail,
            )
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=detail,
            )
        return response
    except OrchestrationNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except OrchestrationTransitionError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    except OrchestrationValidationError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except TenantNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except TenantTransitionError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    except TenantValidationError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.post("/{tenant_id}/fail", response_model=TenantRead)
def fail_tenant_provisioning(
    tenant_id: str,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles(GlobalRole.super_admin, GlobalRole.admin)
    ),
):
    try:
        tenant = get_tenant_by_id(db, tenant_id)
        if tenant.provision_status == TenantProvisionStatus.pending:
            start_provisioning_service(
                db,
                tenant.id,
                actor_user_id=current_user.id,
                ip_address=request.client.host if request.client else None,
                user_agent=request.headers.get("user-agent"),
            )

        return fail_provisioning_service(
            db,
            tenant.id,
            actor_user_id=current_user.id,
            ip_address=request.client.host if request.client else None,
            user_agent=request.headers.get("user-agent"),
        )
    except TenantNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except TenantTransitionError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    except TenantValidationError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.delete("/{tenant_id}", status_code=status.HTTP_200_OK)
def delete_tenant(
    tenant_id: str,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles(GlobalRole.super_admin, GlobalRole.admin)
    ),
):
    try:
        delete_tenant_service(
            db,
            tenant_id,
            actor_user_id=current_user.id,
            ip_address=request.client.host if request.client else None,
            user_agent=request.headers.get("user-agent"),
        )
        return {"tenant_id": tenant_id, "message": "Tenant deleted"}
    except TenantNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except TenantValidationError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

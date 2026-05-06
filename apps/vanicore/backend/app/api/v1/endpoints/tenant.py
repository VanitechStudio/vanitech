import logging
import uuid

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.connectors.dummy_connector import DummyConnector
from app.connectors.registry import get_connector
from app.api.deps.auth import require_roles
from app.core.config import settings
from app.db.session import get_db
from app.models.product import Product
from app.models.tenant import TenantPlan, TenantProvisionStatus, TenantStatus
from app.models.user import GlobalRole, User
from app.schemas.tenant import (
    TenantCreate,
    TenantPlanQuotaUpdate,
    TenantRead,
    TenantStatusUpdate,
)
from app.services.audit_service import log_audit_event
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


def _resolve_product_connector(product: Product):
    connector_type = ((product.connector_type or "dummy").strip().lower()) or "dummy"
    connector_kwargs = {}
    if connector_type == "pecs":
        connector_kwargs = {
            "base_url": product.base_url,
            "api_key": settings.pecs_connector_api_key,
            "product_code": settings.pecs_connector_product_code,
            "timeout": settings.pecs_connector_timeout_seconds,
        }

    try:
        if "product_code" in connector_kwargs:
            connector = get_connector(
                connector_type=connector_type,
                **connector_kwargs,
            )
        else:
            connector = get_connector(
                product_code=product.code,
                connector_type=connector_type,
                **connector_kwargs,
            )
    except ValueError as exc:
        if connector_type in {"internal", "dummy"}:
            return DummyConnector(), connector_type
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Connector configuration failed: {exc}",
        ) from exc

    return connector, connector_type


def _load_product_for_tenant(db: Session, product_id: str) -> Product:
    product = db.query(Product).filter(Product.id == product_id).first()
    if product is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
    return product


def _normalize_plan_for_payload(plan: TenantPlan) -> str:
    return getattr(plan, "value", str(plan))


def _normalize_status_for_payload(status_value: TenantStatus) -> str:
    return getattr(status_value, "value", str(status_value))


def _resolve_connector_type_value(product: Product | None) -> str:
    if product is None:
        return "unknown"
    return ((product.connector_type or "dummy").strip().lower()) or "dummy"


def _log_auto_provision_event(
    db: Session,
    *,
    action: str,
    tenant_id: str,
    actor_user_id: str,
    product_id: str,
    connector_type: str,
    provision_status: str | None = None,
    message: str | None = None,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> None:
    metadata: dict[str, str] = {
        "tenant_id": tenant_id,
        "product_id": product_id,
        "connector_type": connector_type,
    }
    if provision_status:
        metadata["provision_status"] = provision_status
    if message:
        metadata["message"] = message

    try:
        log_audit_event(
            db,
            actor_user_id=actor_user_id,
            action=action,
            resource_type="tenant",
            resource_id=tenant_id,
            metadata=metadata,
            ip_address=ip_address,
            user_agent=user_agent,
        )
        db.commit()
    except Exception as exc:
        db.rollback()
        logger.warning(
            "tenant_auto_provision_audit step=failed action=%s tenant_id=%s error=%s",
            action,
            tenant_id,
            exc,
            exc_info=True,
        )


def _log_tenant_lifecycle_event(
    db: Session,
    *,
    action: str,
    tenant_id: str,
    actor_user_id: str,
    product_id: str,
    connector_type: str,
    connector_request_id: str | None = None,
    previous_status: str | None = None,
    new_status: str | None = None,
    previous_plan: str | None = None,
    new_plan: str | None = None,
    previous_quota_bytes: int | None = None,
    new_quota_bytes: int | None = None,
    error_message: str | None = None,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> None:
    metadata: dict[str, str | int] = {
        "tenant_id": tenant_id,
        "product_id": product_id,
        "connector_type": connector_type,
    }
    if connector_request_id:
        metadata["connector_request_id"] = connector_request_id
    if previous_status:
        metadata["previous_status"] = previous_status
    if new_status:
        metadata["new_status"] = new_status
    if previous_plan:
        metadata["previous_plan"] = previous_plan
    if new_plan:
        metadata["new_plan"] = new_plan
    if previous_quota_bytes is not None:
        metadata["previous_quota_bytes"] = int(previous_quota_bytes)
    if new_quota_bytes is not None:
        metadata["new_quota_bytes"] = int(new_quota_bytes)
    if error_message:
        metadata["error"] = error_message

    try:
        log_audit_event(
            db,
            actor_user_id=actor_user_id,
            action=action,
            resource_type="tenant",
            resource_id=tenant_id,
            metadata=metadata,
            ip_address=ip_address,
            user_agent=user_agent,
        )
        db.commit()
    except Exception as exc:
        db.rollback()
        logger.warning(
            "tenant_lifecycle_audit step=failed action=%s tenant_id=%s error=%s",
            action,
            tenant_id,
            exc,
            exc_info=True,
        )


@router.post("", response_model=TenantRead, status_code=status.HTTP_201_CREATED)
def create_tenant(
    payload: TenantCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles(GlobalRole.super_admin, GlobalRole.admin)
    ),
):
    client_ip = request.client.host if request.client else None
    user_agent = request.headers.get("user-agent")
    try:
        tenant = create_tenant_service(
            db,
            payload,
            actor_user_id=current_user.id,
            ip_address=client_ip,
            user_agent=user_agent,
        )

        product = db.query(Product).filter(Product.id == tenant.product_id).first()
        connector_type = _resolve_connector_type_value(product)
        _log_auto_provision_event(
            db,
            action="tenant_auto_provision_started",
            tenant_id=tenant.id,
            actor_user_id=current_user.id,
            product_id=tenant.product_id,
            connector_type=connector_type,
            provision_status=getattr(
                tenant.provision_status,
                "value",
                str(tenant.provision_status),
            ),
            message="Automatic provisioning requested after tenant creation.",
            ip_address=client_ip,
            user_agent=user_agent,
        )

        try:
            provision_response = provision_tenant_flow(
                db,
                tenant.id,
                actor_user_id=current_user.id,
                ip_address=client_ip,
                user_agent=user_agent,
            )
        except (
            OrchestrationNotFoundError,
            OrchestrationTransitionError,
            OrchestrationValidationError,
            TenantNotFoundError,
            TenantTransitionError,
            TenantValidationError,
        ) as exc:
            logger.error(
                "tenant_auto_provision step=exception tenant_id=%s product_id=%s connector_type=%s error=%s",
                tenant.id,
                tenant.product_id,
                connector_type,
                exc,
                exc_info=True,
            )
            _log_auto_provision_event(
                db,
                action="tenant_auto_provision_failed",
                tenant_id=tenant.id,
                actor_user_id=current_user.id,
                product_id=tenant.product_id,
                connector_type=connector_type,
                provision_status="failed",
                message=str(exc),
                ip_address=client_ip,
                user_agent=user_agent,
            )
        else:
            resolved_connector_type = str(
                provision_response.get("connector_type") or connector_type
            )
            resolved_provision_status = str(
                provision_response.get("provision_status")
                or getattr(tenant.provision_status, "value", str(tenant.provision_status))
            )
            auto_message = str(
                provision_response.get("message")
                or "Automatic provisioning completed."
            )
            if str(provision_response.get("status", "")).lower() == "success":
                _log_auto_provision_event(
                    db,
                    action="tenant_auto_provision_success",
                    tenant_id=tenant.id,
                    actor_user_id=current_user.id,
                    product_id=tenant.product_id,
                    connector_type=resolved_connector_type,
                    provision_status=resolved_provision_status,
                    message=auto_message,
                    ip_address=client_ip,
                    user_agent=user_agent,
                )
            else:
                logger.warning(
                    "tenant_auto_provision step=failed tenant_id=%s product_id=%s connector_type=%s detail=%s",
                    tenant.id,
                    tenant.product_id,
                    resolved_connector_type,
                    auto_message,
                )
                _log_auto_provision_event(
                    db,
                    action="tenant_auto_provision_failed",
                    tenant_id=tenant.id,
                    actor_user_id=current_user.id,
                    product_id=tenant.product_id,
                    connector_type=resolved_connector_type,
                    provision_status=resolved_provision_status,
                    message=auto_message,
                    ip_address=client_ip,
                    user_agent=user_agent,
                )

        return get_tenant_by_id(db, tenant.id)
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


@router.patch("/{tenant_id}/plan", response_model=TenantRead)
def update_tenant_plan_quota(
    tenant_id: str,
    payload: TenantPlanQuotaUpdate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles(GlobalRole.super_admin, GlobalRole.admin)
    ),
):
    try:
        tenant = get_tenant_by_id(db, tenant_id)
    except TenantNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except TenantValidationError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    target_plan = payload.plan or tenant.plan
    target_quota_bytes = (
        int(payload.quota_bytes)
        if payload.quota_bytes is not None
        else int(tenant.quota_bytes or 0)
    )
    if target_quota_bytes < 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="quota_bytes must be zero or greater",
        )

    product = _load_product_for_tenant(db, tenant.product_id)
    connector, connector_type = _resolve_product_connector(product)
    connector_request_id = str(uuid.uuid4())

    previous_plan = tenant.plan
    previous_quota_bytes = int(tenant.quota_bytes or 0)

    connector_payload = {
        "plan": _normalize_plan_for_payload(target_plan),
        "quota": {"storage_bytes": target_quota_bytes},
    }
    client_ip = request.client.host if request.client else None
    user_agent = request.headers.get("user-agent")
    _log_tenant_lifecycle_event(
        db,
        action="tenant_plan_update_started",
        tenant_id=tenant.id,
        actor_user_id=current_user.id,
        product_id=tenant.product_id,
        connector_type=connector_type,
        connector_request_id=connector_request_id,
        previous_plan=_normalize_plan_for_payload(previous_plan),
        new_plan=_normalize_plan_for_payload(target_plan),
        previous_quota_bytes=previous_quota_bytes,
        new_quota_bytes=target_quota_bytes,
        ip_address=client_ip,
        user_agent=user_agent,
    )

    try:
        connector.update_plan(
            tenant.id,
            connector_payload,
            request_id=connector_request_id,
        )
    except Exception as exc:
        db.rollback()
        _log_tenant_lifecycle_event(
            db,
            action="tenant_plan_update_failed",
            tenant_id=tenant.id,
            actor_user_id=current_user.id,
            product_id=tenant.product_id,
            connector_type=connector_type,
            connector_request_id=connector_request_id,
            previous_plan=_normalize_plan_for_payload(previous_plan),
            new_plan=_normalize_plan_for_payload(target_plan),
            previous_quota_bytes=previous_quota_bytes,
            new_quota_bytes=target_quota_bytes,
            error_message=str(exc),
            ip_address=client_ip,
            user_agent=user_agent,
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Tenant plan sync to product failed: {exc}",
        ) from exc

    try:
        tenant.plan = target_plan
        tenant.quota_bytes = target_quota_bytes
        db.add(tenant)
        log_audit_event(
            db,
            actor_user_id=current_user.id,
            action="tenant_billing_updated",
            resource_type="tenant",
            resource_id=tenant.id,
            metadata={
                "previous_plan": _normalize_plan_for_payload(previous_plan),
                "new_plan": _normalize_plan_for_payload(tenant.plan),
                "previous_quota_bytes": previous_quota_bytes,
                "new_quota_bytes": int(tenant.quota_bytes or 0),
                "connector_type": connector_type,
                "connector_request_id": connector_request_id,
            },
            ip_address=client_ip,
            user_agent=user_agent,
        )
        db.commit()
        db.refresh(tenant)
    except Exception as exc:
        db.rollback()
        _log_tenant_lifecycle_event(
            db,
            action="tenant_plan_update_failed",
            tenant_id=tenant.id,
            actor_user_id=current_user.id,
            product_id=tenant.product_id,
            connector_type=connector_type,
            connector_request_id=connector_request_id,
            previous_plan=_normalize_plan_for_payload(previous_plan),
            new_plan=_normalize_plan_for_payload(target_plan),
            previous_quota_bytes=previous_quota_bytes,
            new_quota_bytes=target_quota_bytes,
            error_message=f"database_update_failed: {exc}",
            ip_address=client_ip,
            user_agent=user_agent,
        )
        raise

    _log_tenant_lifecycle_event(
        db,
        action="tenant_plan_update_success",
        tenant_id=tenant.id,
        actor_user_id=current_user.id,
        product_id=tenant.product_id,
        connector_type=connector_type,
        connector_request_id=connector_request_id,
        previous_plan=_normalize_plan_for_payload(previous_plan),
        new_plan=_normalize_plan_for_payload(tenant.plan),
        previous_quota_bytes=previous_quota_bytes,
        new_quota_bytes=int(tenant.quota_bytes or 0),
        ip_address=client_ip,
        user_agent=user_agent,
    )
    return tenant


@router.patch("/{tenant_id}/status", response_model=TenantRead)
def update_tenant_status(
    tenant_id: str,
    payload: TenantStatusUpdate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles(GlobalRole.super_admin, GlobalRole.admin)
    ),
):
    try:
        tenant = get_tenant_by_id(db, tenant_id)
    except TenantNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except TenantValidationError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    if payload.status not in {TenantStatus.active, TenantStatus.suspended}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="status must be either active or suspended (expired is not currently supported)",
        )

    product = _load_product_for_tenant(db, tenant.product_id)
    connector, connector_type = _resolve_product_connector(product)
    connector_request_id = str(uuid.uuid4())
    client_ip = request.client.host if request.client else None
    user_agent = request.headers.get("user-agent")
    previous_status = tenant.status
    target_status = payload.status

    _log_tenant_lifecycle_event(
        db,
        action="tenant_status_update_started",
        tenant_id=tenant.id,
        actor_user_id=current_user.id,
        product_id=tenant.product_id,
        connector_type=connector_type,
        connector_request_id=connector_request_id,
        previous_status=_normalize_status_for_payload(previous_status),
        new_status=_normalize_status_for_payload(target_status),
        ip_address=client_ip,
        user_agent=user_agent,
    )

    try:
        if target_status == TenantStatus.suspended:
            connector.suspend_tenant(
                tenant.id,
                {
                    "reason": (payload.reason or "").strip() or "manual_admin_action",
                    "message": (payload.message or "").strip() or "Tenant suspended by VaniCore",
                },
                request_id=connector_request_id,
            )
        else:
            connector.reactivate_tenant(
                tenant.id,
                request_id=connector_request_id,
            )
    except Exception as exc:
        db.rollback()
        _log_tenant_lifecycle_event(
            db,
            action="tenant_status_update_failed",
            tenant_id=tenant.id,
            actor_user_id=current_user.id,
            product_id=tenant.product_id,
            connector_type=connector_type,
            connector_request_id=connector_request_id,
            previous_status=_normalize_status_for_payload(previous_status),
            new_status=_normalize_status_for_payload(target_status),
            error_message=str(exc),
            ip_address=client_ip,
            user_agent=user_agent,
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Tenant status sync to product failed: {exc}",
        ) from exc

    try:
        tenant.status = target_status
        db.add(tenant)
        log_audit_event(
            db,
            actor_user_id=current_user.id,
            action="tenant_status_updated",
            resource_type="tenant",
            resource_id=tenant.id,
            metadata={
                "previous_status": _normalize_status_for_payload(previous_status),
                "new_status": _normalize_status_for_payload(tenant.status),
                "connector_type": connector_type,
                "connector_request_id": connector_request_id,
            },
            ip_address=client_ip,
            user_agent=user_agent,
        )
        db.commit()
        db.refresh(tenant)
    except Exception as exc:
        db.rollback()
        _log_tenant_lifecycle_event(
            db,
            action="tenant_status_update_failed",
            tenant_id=tenant.id,
            actor_user_id=current_user.id,
            product_id=tenant.product_id,
            connector_type=connector_type,
            connector_request_id=connector_request_id,
            previous_status=_normalize_status_for_payload(previous_status),
            new_status=_normalize_status_for_payload(target_status),
            error_message=f"database_update_failed: {exc}",
            ip_address=client_ip,
            user_agent=user_agent,
        )
        raise

    _log_tenant_lifecycle_event(
        db,
        action="tenant_status_update_success",
        tenant_id=tenant.id,
        actor_user_id=current_user.id,
        product_id=tenant.product_id,
        connector_type=connector_type,
        connector_request_id=connector_request_id,
        previous_status=_normalize_status_for_payload(previous_status),
        new_status=_normalize_status_for_payload(tenant.status),
        ip_address=client_ip,
        user_agent=user_agent,
    )
    return tenant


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

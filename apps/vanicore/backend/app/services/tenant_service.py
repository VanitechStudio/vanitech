import logging

from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.product import Product
from app.models.tenant import Tenant, TenantProvisionStatus, TenantStatus
from app.schemas.tenant import TenantCreate
from app.services.audit_service import log_audit_event


logger = logging.getLogger(__name__)


class TenantServiceError(Exception):
    pass


class TenantValidationError(TenantServiceError):
    pass


class TenantConflictError(TenantServiceError):
    pass


class TenantNotFoundError(TenantServiceError):
    pass


class TenantTransitionError(TenantServiceError):
    pass


def _normalize_required(value: str, field_name: str) -> str:
    normalized = value.strip()
    if not normalized:
        raise TenantValidationError(f"{field_name} is required")
    return normalized


def _normalize_optional(value: str | None) -> str | None:
    if value is None:
        return None
    normalized = value.strip()
    return normalized or None


def _normalize_slug(value: str) -> str:
    return _normalize_required(value, "Tenant slug").lower()


def _get_tenant_or_error(db: Session, tenant_id: str) -> Tenant:
    normalized_tenant_id = _normalize_required(tenant_id, "Tenant ID")
    tenant = db.query(Tenant).filter(Tenant.id == normalized_tenant_id).first()
    if tenant is None:
        raise TenantNotFoundError("Tenant not found")
    return tenant


def create_tenant(
    db: Session,
    payload: TenantCreate,
    *,
    actor_user_id: str | None = None,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> Tenant:
    normalized_product_id = _normalize_required(payload.product_id, "Product ID")
    normalized_name = _normalize_required(payload.name, "Tenant name")
    normalized_slug = _normalize_slug(payload.slug)
    normalized_subdomain = _normalize_optional(payload.subdomain)

    logger.info(
        "tenant_create step=validated_input product_id=%s tenant_slug=%s tenant_name=%s",
        normalized_product_id,
        normalized_slug,
        normalized_name,
    )

    product_exists = db.query(Product.id).filter(Product.id == normalized_product_id).first()
    if product_exists is None:
        logger.warning(
            "tenant_create step=product_not_found product_id=%s tenant_slug=%s",
            normalized_product_id,
            normalized_slug,
        )
        raise TenantValidationError("Product not found")

    existing = (
        db.query(Tenant)
        .filter(
            Tenant.product_id == normalized_product_id,
            func.lower(Tenant.slug) == normalized_slug,
        )
        .first()
    )
    if existing is not None:
        logger.warning(
            "tenant_create step=slug_conflict product_id=%s tenant_slug=%s",
            normalized_product_id,
            normalized_slug,
        )
        raise TenantConflictError("Tenant slug already exists for this product")

    initial_status = payload.status
    if initial_status == TenantStatus.active:
        logger.info(
            "tenant_create step=normalize_initial_status product_id=%s tenant_slug=%s requested_status=%s applied_status=%s",
            normalized_product_id,
            normalized_slug,
            payload.status.value,
            TenantStatus.pending.value,
        )
        initial_status = TenantStatus.pending

    tenant = Tenant(
        product_id=normalized_product_id,
        name=normalized_name,
        slug=normalized_slug,
        subdomain=normalized_subdomain,
        status=initial_status,
        plan=payload.plan,
        quota_bytes=max(0, int(payload.quota_bytes)),
        provision_status=TenantProvisionStatus.pending,
    )

    try:
        db.add(tenant)
        db.flush()
        logger.info(
            "tenant_create step=persisted tenant_id=%s product_id=%s tenant_slug=%s",
            tenant.id,
            tenant.product_id,
            tenant.slug,
        )
        log_audit_event(
            db,
            actor_user_id=actor_user_id,
            action="tenant_created",
            resource_type="tenant",
            resource_id=tenant.id,
            metadata={"product_id": tenant.product_id, "slug": tenant.slug},
            ip_address=ip_address,
            user_agent=user_agent,
        )
        db.commit()
        db.refresh(tenant)
        logger.info(
            "tenant_create step=committed tenant_id=%s product_id=%s tenant_slug=%s provision_status=%s",
            tenant.id,
            tenant.product_id,
            tenant.slug,
            tenant.provision_status.value,
        )
    except IntegrityError as exc:
        db.rollback()
        logger.warning(
            "tenant_create step=integrity_error product_id=%s tenant_slug=%s error=%s",
            normalized_product_id,
            normalized_slug,
            exc,
            exc_info=True,
        )
        raise TenantConflictError("Tenant slug already exists for this product") from exc
    except Exception as exc:
        db.rollback()
        logger.error(
            "tenant_create step=unexpected_error product_id=%s tenant_slug=%s error=%s",
            normalized_product_id,
            normalized_slug,
            exc,
            exc_info=True,
        )
        raise

    return tenant


def get_all_tenants(db: Session) -> list[Tenant]:
    return db.query(Tenant).order_by(Tenant.created_at.desc()).all()


def get_tenant_by_id(db: Session, tenant_id: str) -> Tenant:
    return _get_tenant_or_error(db, tenant_id)


def _transition_provision_status(
    db: Session,
    *,
    tenant: Tenant,
    expected_current: TenantProvisionStatus | tuple[TenantProvisionStatus, ...],
    target: TenantProvisionStatus,
    target_status: TenantStatus | None = None,
    action: str,
    actor_user_id: str | None = None,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> Tenant:
    current = tenant.provision_status
    expected_currents: tuple[TenantProvisionStatus, ...]
    if isinstance(expected_current, tuple):
        expected_currents = expected_current
    else:
        expected_currents = (expected_current,)

    expected_values = ", ".join(status.value for status in expected_currents)
    logger.info(
        "tenant_provision_transition step=validate tenant_id=%s product_id=%s tenant_slug=%s current=%s expected=%s target=%s action=%s",
        tenant.id,
        tenant.product_id,
        tenant.slug,
        current.value,
        expected_values,
        target.value,
        action,
    )
    if current not in expected_currents:
        logger.warning(
            "tenant_provision_transition step=invalid tenant_id=%s product_id=%s tenant_slug=%s current=%s expected=%s target=%s action=%s",
            tenant.id,
            tenant.product_id,
            tenant.slug,
            current.value,
            expected_values,
            target.value,
            action,
        )
        if (
            target == TenantProvisionStatus.provisioning
            and current == TenantProvisionStatus.provisioning
        ):
            raise TenantTransitionError("Tenant provisioning is already in progress")
        raise TenantTransitionError(
            "Invalid provision status transition: "
            f"{current.value} -> {target.value}"
        )

    tenant.provision_status = target
    if target_status is not None:
        tenant.status = target_status

    try:
        db.add(tenant)
        log_audit_event(
            db,
            actor_user_id=actor_user_id,
            action=action,
            resource_type="tenant",
            resource_id=tenant.id,
            metadata={
                "tenant_id": tenant.id,
                "status": tenant.provision_status.value,
                "tenant_status": tenant.status.value,
            },
            ip_address=ip_address,
            user_agent=user_agent,
        )
        db.commit()
        db.refresh(tenant)
        logger.info(
            "tenant_provision_transition step=committed tenant_id=%s product_id=%s tenant_slug=%s status=%s action=%s",
            tenant.id,
            tenant.product_id,
            tenant.slug,
            tenant.provision_status.value,
            action,
        )
    except Exception as exc:
        db.rollback()
        logger.error(
            "tenant_provision_transition step=error tenant_id=%s product_id=%s tenant_slug=%s action=%s error=%s",
            tenant.id,
            tenant.product_id,
            tenant.slug,
            action,
            exc,
            exc_info=True,
        )
        raise

    return tenant


def start_provisioning(
    db: Session,
    tenant_id: str,
    *,
    actor_user_id: str | None = None,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> Tenant:
    tenant = _get_tenant_or_error(db, tenant_id)
    return _transition_provision_status(
        db,
        tenant=tenant,
        expected_current=(
            TenantProvisionStatus.pending,
            TenantProvisionStatus.failed,
        ),
        target=TenantProvisionStatus.provisioning,
        action="tenant_provision_started",
        actor_user_id=actor_user_id,
        ip_address=ip_address,
        user_agent=user_agent,
    )


def complete_provisioning(
    db: Session,
    tenant_id: str,
    *,
    actor_user_id: str | None = None,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> Tenant:
    tenant = _get_tenant_or_error(db, tenant_id)
    return _transition_provision_status(
        db,
        tenant=tenant,
        expected_current=TenantProvisionStatus.provisioning,
        target=TenantProvisionStatus.active,
        action="tenant_provisioned",
        target_status=TenantStatus.active,
        actor_user_id=actor_user_id,
        ip_address=ip_address,
        user_agent=user_agent,
    )


def fail_provisioning(
    db: Session,
    tenant_id: str,
    *,
    actor_user_id: str | None = None,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> Tenant:
    tenant = _get_tenant_or_error(db, tenant_id)
    return _transition_provision_status(
        db,
        tenant=tenant,
        expected_current=TenantProvisionStatus.provisioning,
        target=TenantProvisionStatus.failed,
        action="tenant_provision_failed",
        actor_user_id=actor_user_id,
        ip_address=ip_address,
        user_agent=user_agent,
    )


def delete_tenant(
    db: Session,
    tenant_id: str,
    *,
    actor_user_id: str | None = None,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> None:
    tenant = _get_tenant_or_error(db, tenant_id)

    try:
        tenant_id_value = tenant.id
        product_id_value = tenant.product_id
        slug_value = tenant.slug
        provision_status_value = tenant.provision_status.value

        db.delete(tenant)
        log_audit_event(
            db,
            actor_user_id=actor_user_id,
            action="tenant_deleted",
            resource_type="tenant",
            resource_id=tenant_id_value,
            metadata={
                "tenant_id": tenant_id_value,
                "product_id": product_id_value,
                "slug": slug_value,
                "provision_status": provision_status_value,
            },
            ip_address=ip_address,
            user_agent=user_agent,
        )
        db.commit()
        logger.info(
            "tenant_delete step=committed tenant_id=%s product_id=%s tenant_slug=%s",
            tenant_id_value,
            product_id_value,
            slug_value,
        )
    except Exception as exc:
        db.rollback()
        logger.error(
            "tenant_delete step=error tenant_id=%s error=%s",
            tenant_id,
            exc,
            exc_info=True,
        )
        raise

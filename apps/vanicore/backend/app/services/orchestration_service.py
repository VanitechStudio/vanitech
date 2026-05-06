import logging
import uuid

from sqlalchemy.orm import Session

from app.connectors.dummy_connector import DummyConnector
from app.connectors.registry import get_connector
from app.core.config import settings
from app.models.product import Product
from app.models.tenant import Tenant, TenantProvisionStatus
from app.services.audit_service import log_audit_event
from app.services.tenant_service import (
    TenantNotFoundError,
    TenantTransitionError,
    complete_provisioning,
    fail_provisioning,
    start_provisioning,
)


logger = logging.getLogger(__name__)


class OrchestrationServiceError(Exception):
    pass


class OrchestrationValidationError(OrchestrationServiceError):
    pass


class OrchestrationNotFoundError(OrchestrationServiceError):
    pass


class OrchestrationTransitionError(OrchestrationServiceError):
    pass


def _normalize_required(value: str, field_name: str) -> str:
    normalized = (value or "").strip()
    if not normalized:
        raise OrchestrationValidationError(f"{field_name} is required")
    return normalized


def _log_provision_step(
    *,
    step: str,
    tenant_id: str,
    product_id: str,
    product_code: str,
    tenant_slug: str,
    connector_type: str,
    note: str | None = None,
    error: Exception | None = None,
    level: str = "info",
) -> None:
    parts = [
        f"step={step}",
        f"tenant_id={tenant_id}",
        f"product_id={product_id}",
        f"product_code={product_code}",
        f"tenant_slug={tenant_slug}",
        f"connector_type={connector_type}",
    ]
    if note:
        parts.append(f"note={note}")
    if error is not None:
        parts.append(f"exception={error.__class__.__name__}: {error}")

    message = "tenant_provision " + " ".join(parts)
    normalized_level = (level or "info").lower()

    if normalized_level == "warning":
        logger.warning(message, exc_info=error is not None)
        return

    if normalized_level == "error":
        logger.error(message, exc_info=error is not None)
        return

    logger.info(message)


def _log_orchestration_event(
    db: Session,
    *,
    action: str,
    tenant_id: str,
    product_id: str,
    product_code: str,
    connector_type: str,
    provision_status: str,
    tenant_slug: str | None = None,
    provisioning_step: str | None = None,
    error_message: str | None = None,
    actor_user_id: str | None = None,
    ip_address: str | None = None,
    user_agent: str | None = None,
    connector_result_status: str | None = None,
) -> None:
    metadata = {
        "tenant_id": tenant_id,
        "product_id": product_id,
        "product_code": product_code,
        "connector_type": connector_type,
        "status": provision_status,
    }
    if connector_result_status is not None:
        metadata["connector_result_status"] = connector_result_status
    if tenant_slug:
        metadata["tenant_slug"] = tenant_slug
    if provisioning_step:
        metadata["provisioning_step"] = provisioning_step
    if error_message:
        metadata["error_message"] = error_message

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


def _build_safe_payload(tenant: Tenant, product: Product) -> dict:
    tenant_status = getattr(tenant.status, "value", str(tenant.status))
    tenant_plan = getattr(tenant.plan, "value", str(tenant.plan))
    provision_status = getattr(tenant.provision_status, "value", str(tenant.provision_status))
    subdomain = tenant.subdomain or tenant.slug
    owner_name = f"{tenant.name} Owner"
    owner_email = f"owner+{tenant.slug}@vanicore.dev"

    return {
        "vanicore_tenant_id": tenant.id,
        "vanicore_product_id": product.id,
        "tenant_name": tenant.name,
        "tenant_slug": tenant.slug,
        "subdomain": subdomain,
        "plan": tenant_plan,
        "owner": {
            "email": owner_email,
            "name": owner_name,
        },
        "quota": {},
        "metadata": {
            "source": "vanicore",
            "environment": settings.environment,
            "vanicore_tenant_status": tenant_status,
            "vanicore_provision_status": provision_status,
        },
        "tenant": {
            "id": tenant.id,
            "name": tenant.name,
            "slug": tenant.slug,
            "subdomain": subdomain,
            "status": tenant_status,
            "plan": tenant_plan,
            "provision_status": provision_status,
        },
        "product": {
            "id": product.id,
            "name": product.name,
            "code": product.code,
            "connector_type": product.connector_type,
        },
    }


def _result_payload(
    *,
    tenant_id: str,
    product_id: str,
    product_code: str,
    connector_type: str,
    provision_status: str,
    connector_result: dict,
    status: str,
    message: str,
) -> dict:
    return {
        "tenant_id": tenant_id,
        "product_id": product_id,
        "product_code": product_code,
        "connector_type": connector_type,
        "provision_status": provision_status,
        "status": status,
        "message": message,
        "connector_result": connector_result,
    }


def _verify_pecs_mapping(
    *,
    connector,
    tenant_id: str,
    connector_request_id: str,
    connector_result: dict,
) -> dict:
    provisioned_tenant_id = str(
        connector_result.get("vanicore_tenant_id") or ""
    ).strip()
    if provisioned_tenant_id and provisioned_tenant_id != tenant_id:
        raise ValueError(
            "PECS provision response tenant mismatch "
            f"(expected={tenant_id}, received={provisioned_tenant_id})"
        )

    if not hasattr(connector, "get_usage"):
        raise ValueError("PECS connector does not support tenant usage verification")

    usage_result = connector.get_usage(tenant_id, request_id=connector_request_id)
    if not isinstance(usage_result, dict):
        raise ValueError("PECS usage verification returned non-object response")

    mapped_tenant_id = str(usage_result.get("vanicore_tenant_id") or "").strip()
    if not mapped_tenant_id:
        raise ValueError("PECS usage verification missing vanicore_tenant_id")
    if mapped_tenant_id != tenant_id:
        raise ValueError(
            "PECS usage verification tenant mismatch "
            f"(expected={tenant_id}, received={mapped_tenant_id})"
        )

    mapped_workspace_id = str(usage_result.get("workspace_id") or "").strip()
    if not mapped_workspace_id:
        raise ValueError(
            "PECS usage verification missing workspace_id (tenant mapping not created)"
        )

    return {
        "tenant_id": mapped_tenant_id,
        "workspace_id": mapped_workspace_id,
        "tenant_status": str(usage_result.get("tenant_status") or "").strip() or None,
        "tenant_plan": str(usage_result.get("tenant_plan") or "").strip() or None,
    }


def _resolve_failure_message(failed_result: dict) -> str:
    message_value = failed_result.get("message")
    if isinstance(message_value, str) and message_value.strip():
        return message_value.strip()

    error_value = failed_result.get("error")
    if isinstance(error_value, str) and error_value.strip():
        return error_value.strip().replace("_", " ")

    return "Tenant provisioning failed."


def _mark_failed_orchestration(
    db: Session,
    *,
    tenant: Tenant,
    product: Product,
    connector_type: str,
    failed_result: dict,
    started: bool = False,
    actor_user_id: str | None = None,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> dict:
    if started:
        started_tenant = tenant
    else:
        try:
            started_tenant = start_provisioning(
                db,
                tenant.id,
                actor_user_id=actor_user_id,
                ip_address=ip_address,
                user_agent=user_agent,
            )
        except TenantTransitionError as transition_exc:
            raise OrchestrationTransitionError(str(transition_exc)) from transition_exc
        except TenantNotFoundError as not_found_exc:
            raise OrchestrationNotFoundError(str(not_found_exc)) from not_found_exc

    if not started:
        try:
            _log_orchestration_event(
                db,
                action="tenant_orchestration_started",
                tenant_id=started_tenant.id,
                product_id=product.id,
                product_code=product.code,
                connector_type=connector_type,
                provision_status=getattr(
                    started_tenant.provision_status,
                    "value",
                    str(started_tenant.provision_status),
                ),
                tenant_slug=started_tenant.slug,
                provisioning_step="started",
                actor_user_id=actor_user_id,
                ip_address=ip_address,
                user_agent=user_agent,
            )
        except Exception:
            db.rollback()
            raise

    try:
        failed_tenant = fail_provisioning(
            db,
            started_tenant.id,
            actor_user_id=actor_user_id,
            ip_address=ip_address,
            user_agent=user_agent,
        )
    except TenantTransitionError as transition_exc:
        raise OrchestrationTransitionError(str(transition_exc)) from transition_exc
    except TenantNotFoundError as not_found_exc:
        raise OrchestrationNotFoundError(str(not_found_exc)) from not_found_exc

    failure_message = _resolve_failure_message(failed_result)
    _log_provision_step(
        step="failed",
        tenant_id=failed_tenant.id,
        product_id=product.id,
        product_code=product.code,
        tenant_slug=failed_tenant.slug,
        connector_type=connector_type,
        note=failure_message,
        level="error",
    )

    try:
        _log_orchestration_event(
            db,
            action="tenant_orchestration_failed",
            tenant_id=failed_tenant.id,
            product_id=product.id,
            product_code=product.code,
            connector_type=connector_type,
            provision_status=getattr(
                failed_tenant.provision_status,
                "value",
                str(failed_tenant.provision_status),
            ),
            tenant_slug=failed_tenant.slug,
            provisioning_step="failed",
            error_message=failure_message,
            actor_user_id=actor_user_id,
            ip_address=ip_address,
            user_agent=user_agent,
            connector_result_status=str(failed_result.get("status", "failed")),
        )
    except Exception:
        db.rollback()
        raise

    return _result_payload(
        tenant_id=failed_tenant.id,
        product_id=product.id,
        product_code=product.code,
        connector_type=connector_type,
        provision_status=getattr(
            failed_tenant.provision_status,
            "value",
            str(failed_tenant.provision_status),
        ),
        status="failed",
        message=failure_message,
        connector_result=failed_result,
    )


def provision_tenant_flow(
    db: Session,
    tenant_id: str,
    *,
    actor_user_id: str | None = None,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> dict:
    normalized_tenant_id = _normalize_required(tenant_id, "Tenant ID")

    tenant = db.query(Tenant).filter(Tenant.id == normalized_tenant_id).first()
    if tenant is None:
        raise OrchestrationNotFoundError("Tenant not found")

    product = db.query(Product).filter(Product.id == tenant.product_id).first()
    if product is None:
        raise OrchestrationNotFoundError("Product not found")

    connector_type = ((product.connector_type or "dummy").strip().lower()) or "dummy"
    if tenant.provision_status == TenantProvisionStatus.active:
        _log_provision_step(
            step="already_active",
            tenant_id=tenant.id,
            product_id=product.id,
            product_code=product.code,
            tenant_slug=tenant.slug,
            connector_type=connector_type,
            note="Skipping provisioning because tenant is already active.",
        )
        connector_result = {
            "status": "ok",
            "mode": "idempotent_skip",
            "connector_call": "skipped",
            "reason": "tenant_already_provisioned",
        }
        try:
            _log_orchestration_event(
                db,
                action="tenant_orchestration_skipped",
                tenant_id=tenant.id,
                product_id=product.id,
                product_code=product.code,
                connector_type=connector_type,
                provision_status=getattr(
                    tenant.provision_status,
                    "value",
                    str(tenant.provision_status),
                ),
                tenant_slug=tenant.slug,
                provisioning_step="already_active",
                actor_user_id=actor_user_id,
                ip_address=ip_address,
                user_agent=user_agent,
                connector_result_status=str(connector_result.get("status", "ok")),
            )
        except Exception:
            db.rollback()
            raise

        return _result_payload(
            tenant_id=tenant.id,
            product_id=product.id,
            product_code=product.code,
            connector_type=connector_type,
            provision_status=getattr(
                tenant.provision_status,
                "value",
                str(tenant.provision_status),
            ),
            status="success",
            message="Tenant is already provisioned.",
            connector_result=connector_result,
        )

    _log_provision_step(
        step="context_loaded",
        tenant_id=tenant.id,
        product_id=product.id,
        product_code=product.code,
        tenant_slug=tenant.slug,
        connector_type=connector_type,
        note=f"base_url={(product.base_url or '').strip() or 'n/a'}",
    )

    try:
        started_tenant = start_provisioning(
            db,
            tenant.id,
            actor_user_id=actor_user_id,
            ip_address=ip_address,
            user_agent=user_agent,
        )
    except TenantNotFoundError as exc:
        raise OrchestrationNotFoundError(str(exc)) from exc
    except TenantTransitionError as exc:
        raise OrchestrationTransitionError(str(exc)) from exc

    _log_provision_step(
        step="started",
        tenant_id=started_tenant.id,
        product_id=product.id,
        product_code=product.code,
        tenant_slug=started_tenant.slug,
        connector_type=connector_type,
    )

    try:
        _log_orchestration_event(
            db,
            action="tenant_orchestration_started",
            tenant_id=started_tenant.id,
            product_id=product.id,
            product_code=product.code,
            connector_type=connector_type,
            provision_status=getattr(
                started_tenant.provision_status,
                "value",
                str(started_tenant.provision_status),
            ),
            tenant_slug=started_tenant.slug,
            provisioning_step="started",
            actor_user_id=actor_user_id,
            ip_address=ip_address,
            user_agent=user_agent,
        )
    except Exception:
        db.rollback()
        raise

    # In pre-integration mode we explicitly short-circuit internal and dummy
    # connector types to avoid any external service dependency.
    if connector_type in {"internal", "dummy"}:
        try:
            completed_tenant = complete_provisioning(
                db,
                started_tenant.id,
                actor_user_id=actor_user_id,
                ip_address=ip_address,
                user_agent=user_agent,
            )
        except TenantNotFoundError as exc:
            raise OrchestrationNotFoundError(str(exc)) from exc
        except TenantTransitionError as exc:
            raise OrchestrationTransitionError(str(exc)) from exc

        connector_result = {
            "status": "ok",
            "mode": "pre_integration_local",
            "connector_call": "skipped",
            "reason": f"connector_type_{connector_type}_provisioning_is_local",
        }

        _log_provision_step(
            step="completed",
            tenant_id=completed_tenant.id,
            product_id=product.id,
            product_code=product.code,
            tenant_slug=completed_tenant.slug,
            connector_type=connector_type,
            note="Provisioned without external connector call.",
        )

        try:
            _log_orchestration_event(
                db,
                action="tenant_orchestration_completed",
                tenant_id=completed_tenant.id,
                product_id=product.id,
                product_code=product.code,
                connector_type=connector_type,
                provision_status=getattr(
                    completed_tenant.provision_status,
                    "value",
                    str(completed_tenant.provision_status),
                ),
                tenant_slug=completed_tenant.slug,
                provisioning_step="completed",
                actor_user_id=actor_user_id,
                ip_address=ip_address,
                user_agent=user_agent,
                connector_result_status=str(connector_result.get("status", "ok")),
            )
        except Exception:
            db.rollback()
            raise

        return _result_payload(
            tenant_id=completed_tenant.id,
            product_id=product.id,
            product_code=product.code,
            connector_type=connector_type,
            provision_status=getattr(
                completed_tenant.provision_status,
                "value",
                str(completed_tenant.provision_status),
            ),
            status="success",
            message="Tenant provisioned successfully in pre-integration mode.",
            connector_result=connector_result,
        )

    connector = None
    used_dummy_fallback = False
    connector_request_id = str(uuid.uuid4())
    try:
        connector_kwargs = {}
        if connector_type == "pecs":
            connector_kwargs = {
                "base_url": product.base_url,
                "api_key": settings.pecs_connector_api_key,
                "product_code": settings.pecs_connector_product_code,
                "timeout": settings.pecs_connector_timeout_seconds,
            }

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
        _log_provision_step(
            step="connector_resolved",
            tenant_id=started_tenant.id,
            product_id=product.id,
            product_code=product.code,
            tenant_slug=started_tenant.slug,
            connector_type=connector_type,
            note=f"Resolved configured connector request_id={connector_request_id}.",
        )
    except ValueError as exc:
        if connector_type == "pecs":
            _log_provision_step(
                step="connector_configuration_failed",
                tenant_id=started_tenant.id,
                product_id=product.id,
                product_code=product.code,
                tenant_slug=started_tenant.slug,
                connector_type=connector_type,
                note="PECS connector is not configured correctly.",
                error=exc,
                level="error",
            )
            failed_result = {
                "status": "failed",
                "error": "connector_configuration_error",
                "error_type": exc.__class__.__name__,
                "message": str(exc),
                "request_id": connector_request_id,
            }
            return _mark_failed_orchestration(
                db,
                tenant=started_tenant,
                product=product,
                connector_type=connector_type,
                failed_result=failed_result,
                started=True,
                actor_user_id=actor_user_id,
                ip_address=ip_address,
                user_agent=user_agent,
            )

        # No connector is configured yet for this type. Fall back to dummy in
        # pre-integration mode so VaniCore validation can continue.
        used_dummy_fallback = True
        connector = DummyConnector()
        _log_provision_step(
            step="dummy_fallback",
            tenant_id=started_tenant.id,
            product_id=product.id,
            product_code=product.code,
            tenant_slug=started_tenant.slug,
            connector_type=connector_type,
            note=f"No configured connector found; using dummy adapter request_id={connector_request_id}.",
            error=exc,
            level="warning",
        )
    except Exception as exc:
        _log_provision_step(
            step="connector_resolution_failed",
            tenant_id=started_tenant.id,
            product_id=product.id,
            product_code=product.code,
            tenant_slug=started_tenant.slug,
            connector_type=connector_type,
            note="Unexpected connector resolution error.",
            error=exc,
            level="error",
        )
        failed_result = {
            "status": "failed",
            "error": "connector_resolution_failed",
            "error_type": exc.__class__.__name__,
            "message": str(exc),
            "request_id": connector_request_id,
        }
        return _mark_failed_orchestration(
            db,
            tenant=started_tenant,
            product=product,
            connector_type=connector_type,
            failed_result=failed_result,
            started=True,
            actor_user_id=actor_user_id,
            ip_address=ip_address,
            user_agent=user_agent,
        )

    safe_payload = _build_safe_payload(started_tenant, product)
    safe_payload.setdefault("metadata", {})
    if isinstance(safe_payload["metadata"], dict):
        safe_payload["metadata"]["request_id"] = connector_request_id

    try:
        if hasattr(connector, "provision_tenant"):
            connector_result = connector.provision_tenant(
                safe_payload,
                request_id=connector_request_id,
            )
        else:
            connector_result = connector.create_tenant(safe_payload)
        if not isinstance(connector_result, dict):
            connector_result = {"status": "ok", "result": connector_result}
        connector_result.setdefault("request_id", connector_request_id)

        if used_dummy_fallback:
            connector_result = {
                **connector_result,
                "mode": "dummy_fallback",
                "connector_call": "local_dummy",
                "fallback_reason": "no_real_connector_configured",
            }

        if connector_type == "pecs":
            mapping_verification = _verify_pecs_mapping(
                connector=connector,
                tenant_id=started_tenant.id,
                connector_request_id=connector_request_id,
                connector_result=connector_result,
            )
            connector_result["mapping_verification"] = mapping_verification
            _log_provision_step(
                step="mapping_verified",
                tenant_id=started_tenant.id,
                product_id=product.id,
                product_code=product.code,
                tenant_slug=started_tenant.slug,
                connector_type=connector_type,
                note=f"workspace_id={mapping_verification.get('workspace_id')}",
            )

        completed_tenant = complete_provisioning(
            db,
            started_tenant.id,
            actor_user_id=actor_user_id,
            ip_address=ip_address,
            user_agent=user_agent,
        )

        _log_provision_step(
            step="completed",
            tenant_id=completed_tenant.id,
            product_id=product.id,
            product_code=product.code,
            tenant_slug=completed_tenant.slug,
            connector_type=connector_type,
            note="Provisioned after connector execution.",
        )

        try:
            _log_orchestration_event(
                db,
                action="tenant_orchestration_completed",
                tenant_id=completed_tenant.id,
                product_id=product.id,
                product_code=product.code,
                connector_type=connector_type,
                provision_status=getattr(
                    completed_tenant.provision_status,
                    "value",
                    str(completed_tenant.provision_status),
                ),
                tenant_slug=completed_tenant.slug,
                provisioning_step="completed",
                actor_user_id=actor_user_id,
                ip_address=ip_address,
                user_agent=user_agent,
                connector_result_status=str(connector_result.get("status", "ok")),
            )
        except Exception:
            db.rollback()
            raise

        success_message = "Tenant provisioned successfully."
        if used_dummy_fallback:
            success_message = (
                "Tenant provisioned successfully using dummy adapter "
                "(no real connector configured)."
            )

        return _result_payload(
            tenant_id=completed_tenant.id,
            product_id=product.id,
            product_code=product.code,
            connector_type=connector_type,
            provision_status=getattr(
                completed_tenant.provision_status,
                "value",
                str(completed_tenant.provision_status),
            ),
            status="success",
            message=success_message,
            connector_result=connector_result,
        )
    except Exception as exc:
        _log_provision_step(
            step="connector_execution_failed",
            tenant_id=started_tenant.id,
            product_id=product.id,
            product_code=product.code,
            tenant_slug=started_tenant.slug,
            connector_type=connector_type,
            error=exc,
            level="error",
        )

        failed_result = {
            "status": "failed",
            "error": "connector_execution_failed",
            "error_type": exc.__class__.__name__,
            "message": str(exc),
        }
        return _mark_failed_orchestration(
            db,
            tenant=started_tenant,
            product=product,
            connector_type=connector_type,
            failed_result=failed_result,
            started=True,
            actor_user_id=actor_user_id,
            ip_address=ip_address,
            user_agent=user_agent,
        )

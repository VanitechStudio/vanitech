from sqlalchemy.orm import Session

from app.connectors.registry import get_connector
from app.core.config import settings
from app.models.product import Product
from app.models.tenant import Tenant
from app.services.audit_service import log_audit_event


class ConnectorExecutionError(Exception):
    pass


class ConnectorExecutionValidationError(ConnectorExecutionError):
    pass


class ConnectorExecutionNotFoundError(ConnectorExecutionError):
    pass


def _normalize_required(value: str, field_name: str) -> str:
    normalized = (value or "").strip()
    if not normalized:
        raise ConnectorExecutionValidationError(f"{field_name} is required")
    return normalized


def run_tenant_health_check(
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
        raise ConnectorExecutionNotFoundError("Tenant not found")

    product = db.query(Product).filter(Product.id == tenant.product_id).first()
    if product is None:
        raise ConnectorExecutionNotFoundError("Product not found")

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
        raise ConnectorExecutionValidationError(str(exc)) from exc

    result = connector.health_check()
    response_payload = {
        "tenant_id": tenant.id,
        "product_id": product.id,
        "product_code": product.code,
        "connector_type": connector_type,
        "result": result,
    }

    try:
        metadata = {
            "tenant_id": tenant.id,
            "product_id": product.id,
            "product_code": product.code,
            "connector_type": connector_type,
        }
        if isinstance(result, dict) and "status" in result:
            metadata["result_status"] = result.get("status")

        log_audit_event(
            db,
            actor_user_id=actor_user_id,
            action="connector_health_check_run",
            resource_type="tenant",
            resource_id=tenant.id,
            metadata=metadata,
            ip_address=ip_address,
            user_agent=user_agent,
        )
        db.commit()
    except Exception:
        db.rollback()
        raise

    return response_payload

import logging

from sqlalchemy import MetaData, Table, func, inspect
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.product import Product
from app.models.product_api_key import ProductApiKey
from app.models.tenant import Tenant, TenantStatus
from app.schemas.product import ProductCreate
from app.services.audit_service import log_audit_event


logger = logging.getLogger(__name__)


class ProductServiceError(Exception):
    pass


class ProductValidationError(ProductServiceError):
    pass


class ProductConflictError(ProductServiceError):
    pass


class ProductNotFoundError(ProductServiceError):
    pass


class ProductDeleteConflictError(ProductServiceError):
    pass


def _normalize_required(value: str, field_name: str) -> str:
    normalized = value.strip()
    if not normalized:
        raise ProductValidationError(f"{field_name} is required")
    return normalized


def _normalize_optional(value: str | None) -> str | None:
    if value is None:
        return None
    normalized = value.strip()
    return normalized or None


def _normalize_code(value: str) -> str:
    return _normalize_required(value, "Product code").upper()


def _normalize_connector_type(value: str | None) -> str:
    if value is None:
        return "dummy"
    normalized = value.strip().lower()
    return normalized or "dummy"


def _find_additional_product_dependencies(
    db: Session,
    *,
    product_id: str,
) -> list[tuple[str, int]]:
    bind = db.get_bind()
    if bind is None:
        return []

    inspector = inspect(bind)
    metadata = MetaData()
    dependency_counts: list[tuple[str, int]] = []

    known_dependency_tables = {
        Product.__tablename__,
        Tenant.__tablename__,
        ProductApiKey.__tablename__,
    }

    for table_name in inspector.get_table_names():
        if table_name in known_dependency_tables:
            continue

        foreign_keys = inspector.get_foreign_keys(table_name)
        if not foreign_keys:
            continue

        table = Table(table_name, metadata, autoload_with=bind)

        for foreign_key in foreign_keys:
            if foreign_key.get("referred_table") != Product.__tablename__:
                continue

            constrained_columns = foreign_key.get("constrained_columns") or []
            referred_columns = foreign_key.get("referred_columns") or []

            for constrained_column, referred_column in zip(
                constrained_columns, referred_columns
            ):
                if referred_column != "id":
                    continue
                if constrained_column not in table.c:
                    continue

                count = (
                    db.query(func.count())
                    .select_from(table)
                    .filter(table.c[constrained_column] == product_id)
                    .scalar()
                )
                normalized_count = int(count or 0)
                if normalized_count > 0:
                    dependency_counts.append((table_name, normalized_count))

                break

    return dependency_counts


def create_product(
    db: Session,
    payload: ProductCreate,
    *,
    actor_user_id: str | None = None,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> Product:
    normalized_name = _normalize_required(payload.name, "Product name")
    normalized_code = _normalize_code(payload.code)
    normalized_connector_type = _normalize_connector_type(payload.connector_type)
    normalized_base_url = _normalize_required(payload.base_url, "Product base URL")
    normalized_public_url = _normalize_optional(payload.public_url)

    existing = (
        db.query(Product)
        .filter(func.lower(Product.code) == normalized_code.lower())
        .first()
    )
    if existing is not None:
        raise ProductConflictError("Product code already exists")

    product = Product(
        name=normalized_name,
        code=normalized_code,
        connector_type=normalized_connector_type,
        base_url=normalized_base_url,
        public_url=normalized_public_url,
        is_active=payload.is_active,
    )

    try:
        db.add(product)
        db.flush()
        log_audit_event(
            db,
            actor_user_id=actor_user_id,
            action="product_created",
            resource_type="product",
            resource_id=product.id,
            metadata={"code": product.code, "connector_type": product.connector_type},
            ip_address=ip_address,
            user_agent=user_agent,
        )
        log_audit_event(
            db,
            actor_user_id=actor_user_id,
            action="product_connector_updated",
            resource_type="product",
            resource_id=product.id,
            metadata={"connector_type": product.connector_type},
            ip_address=ip_address,
            user_agent=user_agent,
        )
        db.commit()
        db.refresh(product)
    except IntegrityError as exc:
        db.rollback()
        raise ProductConflictError("Product code already exists") from exc
    except Exception:
        db.rollback()
        raise

    return product


def get_all_products(db: Session) -> list[Product]:
    return db.query(Product).order_by(Product.created_at.desc()).all()


def delete_product(
    db: Session,
    product_id: str,
    *,
    actor_user_id: str | None = None,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> None:
    normalized_product_id = _normalize_required(product_id, "Product ID")

    product = db.query(Product).filter(Product.id == normalized_product_id).first()
    if product is None:
        raise ProductNotFoundError("Product not found")

    product_id_value = product.id
    product_code_value = product.code
    connector_type_value = product.connector_type

    active_tenant_count = (
        db.query(Tenant.id)
        .filter(
            Tenant.product_id == normalized_product_id,
            Tenant.status == TenantStatus.active,
        )
        .count()
    )
    if active_tenant_count > 0:
        logger.warning(
            "product_delete blocked product_id=%s code=%s dependency_type=active_tenants count=%s",
            product_id_value,
            product_code_value,
            active_tenant_count,
        )
        raise ProductDeleteConflictError("Cannot delete product with active tenants")

    tenant_count = (
        db.query(Tenant.id)
        .filter(Tenant.product_id == normalized_product_id)
        .count()
    )
    if tenant_count > 0:
        logger.warning(
            "product_delete blocked product_id=%s code=%s dependency_type=tenants count=%s",
            product_id_value,
            product_code_value,
            tenant_count,
        )
        raise ProductDeleteConflictError("Cannot delete product with existing tenants")

    active_api_key_count = (
        db.query(ProductApiKey.id)
        .filter(
            ProductApiKey.product_id == normalized_product_id,
            ProductApiKey.is_active.is_(True),
        )
        .count()
    )
    if active_api_key_count > 0:
        logger.warning(
            "product_delete blocked product_id=%s code=%s dependency_type=active_api_keys count=%s",
            product_id_value,
            product_code_value,
            active_api_key_count,
        )
        raise ProductDeleteConflictError("Cannot delete product with active API keys")

    additional_dependencies = _find_additional_product_dependencies(
        db,
        product_id=normalized_product_id,
    )
    if additional_dependencies:
        dependency_type, dependency_count = additional_dependencies[0]
        logger.warning(
            "product_delete blocked product_id=%s code=%s dependency_type=%s count=%s",
            product_id_value,
            product_code_value,
            dependency_type,
            dependency_count,
        )
        raise ProductDeleteConflictError(
            f"Cannot delete product with dependent {dependency_type} records"
        )

    try:
        revoked_api_key_count = (
            db.query(ProductApiKey.id)
            .filter(
                ProductApiKey.product_id == normalized_product_id,
                ProductApiKey.is_active.is_(False),
            )
            .count()
        )
        if revoked_api_key_count > 0:
            cleaned_revoked_count = (
                db.query(ProductApiKey)
                .filter(
                    ProductApiKey.product_id == normalized_product_id,
                    ProductApiKey.is_active.is_(False),
                )
                .delete(synchronize_session=False)
            )
            logger.info(
                "product_delete cleanup product_id=%s code=%s dependency_type=revoked_api_keys count=%s",
                product_id_value,
                product_code_value,
                cleaned_revoked_count,
            )

        db.delete(product)
        log_audit_event(
            db,
            actor_user_id=actor_user_id,
            action="product_deleted",
            resource_type="product",
            resource_id=product_id_value,
            metadata={
                "product_id": product_id_value,
                "code": product_code_value,
                "connector_type": connector_type_value,
            },
            ip_address=ip_address,
            user_agent=user_agent,
        )
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        logger.warning(
            "product_delete blocked product_id=%s code=%s dependency_type=fk_constraint count=1 error=%s",
            product_id_value,
            product_code_value,
            exc,
            exc_info=True,
        )
        raise ProductDeleteConflictError(
            "Cannot delete product due to existing dependent records"
        ) from exc
    except Exception:
        db.rollback()
        raise

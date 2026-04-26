import hashlib
import secrets
from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.models.product import Product
from app.models.product_api_key import ProductApiKey
from app.schemas.product_api_key import ProductApiKeyCreate
from app.services.audit_service import log_audit_event


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class ProductApiKeyServiceError(Exception):
    pass


class ProductApiKeyValidationError(ProductApiKeyServiceError):
    pass


def _normalize_required(value: str, field_name: str) -> str:
    normalized = value.strip()
    if not normalized:
        raise ProductApiKeyValidationError(f"{field_name} is required")
    return normalized


def _generate_raw_key() -> str:
    secret = secrets.token_urlsafe(32)
    return f"vck_{secret}"


def _build_key_prefix(raw_key: str) -> str:
    return raw_key[:12]


def _hash_key(raw_key: str) -> str:
    return hashlib.sha256(raw_key.encode("utf-8")).hexdigest()


def _require_product_exists(db: Session, product_id: str) -> None:
    product_exists = db.query(Product.id).filter(Product.id == product_id).first()
    if product_exists is None:
        raise ProductApiKeyValidationError("Product not found")


def create_product_api_key(
    db: Session,
    product_id: str,
    payload: ProductApiKeyCreate,
    *,
    actor_user_id: str | None = None,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> tuple[ProductApiKey, str]:
    normalized_product_id = _normalize_required(product_id, "Product ID")
    normalized_name = _normalize_required(payload.name, "API key name")
    _require_product_exists(db, normalized_product_id)

    raw_key = _generate_raw_key()
    key_prefix = _build_key_prefix(raw_key)
    key_hash = _hash_key(raw_key)

    record = ProductApiKey(
        product_id=normalized_product_id,
        name=normalized_name,
        key_prefix=key_prefix,
        key_hash=key_hash,
        is_active=True,
    )

    try:
        db.add(record)
        db.flush()
        log_audit_event(
            db,
            actor_user_id=actor_user_id,
            action="product_api_key_created",
            resource_type="product_api_key",
            resource_id=record.id,
            metadata={
                "api_key_id": record.id,
                "key_prefix": record.key_prefix,
            },
            ip_address=ip_address,
            user_agent=user_agent,
        )
        db.commit()
        db.refresh(record)
    except Exception:
        db.rollback()
        raise

    return record, raw_key


def list_product_api_keys(db: Session, product_id: str) -> list[ProductApiKey]:
    normalized_product_id = _normalize_required(product_id, "Product ID")
    _require_product_exists(db, normalized_product_id)
    return (
        db.query(ProductApiKey)
        .filter(ProductApiKey.product_id == normalized_product_id)
        .order_by(ProductApiKey.created_at.desc())
        .all()
    )


def revoke_product_api_key(
    db: Session,
    key_id: str,
    *,
    actor_user_id: str | None = None,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> ProductApiKey:
    normalized_key_id = _normalize_required(key_id, "API key ID")

    record = db.query(ProductApiKey).filter(ProductApiKey.id == normalized_key_id).first()
    if record is None:
        raise ProductApiKeyValidationError("API key not found")

    if record.revoked_at is not None:
        raise ProductApiKeyValidationError("API key is already revoked")

    record.is_active = False
    record.revoked_at = utcnow()

    try:
        db.add(record)
        log_audit_event(
            db,
            actor_user_id=actor_user_id,
            action="product_api_key_revoked",
            resource_type="product_api_key",
            resource_id=record.id,
            metadata={
                "api_key_id": record.id,
                "key_prefix": record.key_prefix,
            },
            ip_address=ip_address,
            user_agent=user_agent,
        )
        db.commit()
        db.refresh(record)
    except Exception:
        db.rollback()
        raise

    return record

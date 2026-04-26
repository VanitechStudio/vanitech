import argparse
import sys
from dataclasses import dataclass

from sqlalchemy import and_, func, or_
from sqlalchemy.orm import Session

from app.db.session import SessionLocal
from app.models.audit_log import AuditLog
from app.models.product import Product
from app.models.product_api_key import ProductApiKey
from app.models.tenant import Tenant


TARGET_PRODUCT_CODES = {
    "ORCH_BROKEN",
    "BROKEN_CONN",
    "SUPPORT",
    "BILLING",
    "CRM",
}

TARGET_PRODUCT_NAMES = {
    "Orch Broken",
    "Broken Connector Product",
    "Support",
    "Billing",
    "CRM",
}

TARGET_TENANT_NAMES = {
    "Orch True Success",
    "Orch Failure",
    "Orch Success",
    "Broken Tenant",
    "Orchestration Co",
}


@dataclass
class CleanupSummary:
    products_found: int = 0
    tenants_found: int = 0
    api_keys_found: int = 0
    audit_logs_found: int = 0
    products_deleted: int = 0
    tenants_deleted: int = 0
    api_keys_deleted: int = 0
    audit_logs_deleted: int = 0


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Clean VaniCore development dummy/test product and tenant data",
    )
    parser.add_argument(
        "--confirm",
        action="store_true",
        help="Apply deletion changes (default is dry-run)",
    )
    return parser.parse_args()


def normalize_lower(values: set[str]) -> set[str]:
    return {value.strip().lower() for value in values if value.strip()}


def find_target_products(db: Session) -> list[Product]:
    code_filters = normalize_lower(TARGET_PRODUCT_CODES)
    name_filters = normalize_lower(TARGET_PRODUCT_NAMES)

    return (
        db.query(Product)
        .filter(
            or_(
                func.lower(Product.code).in_(code_filters),
                func.lower(Product.name).in_(name_filters),
            )
        )
        .all()
    )


def find_target_tenants(db: Session, product_ids: set[str]) -> list[Tenant]:
    tenant_name_filters = normalize_lower(TARGET_TENANT_NAMES)

    filters = [func.lower(Tenant.name).in_(tenant_name_filters)]
    if product_ids:
        filters.append(Tenant.product_id.in_(product_ids))

    return db.query(Tenant).filter(or_(*filters)).all()


def find_related_api_keys(db: Session, product_ids: set[str]) -> list[ProductApiKey]:
    if not product_ids:
        return []
    return db.query(ProductApiKey).filter(ProductApiKey.product_id.in_(product_ids)).all()


def find_related_audit_logs(
    db: Session,
    product_ids: set[str],
    tenant_ids: set[str],
) -> list[AuditLog]:
    filters = []

    if product_ids:
        filters.append(
            and_(
                func.lower(AuditLog.resource_type) == "product",
                AuditLog.resource_id.in_(product_ids),
            )
        )

    if tenant_ids:
        filters.append(
            and_(
                func.lower(AuditLog.resource_type) == "tenant",
                AuditLog.resource_id.in_(tenant_ids),
            )
        )

    if not filters:
        return []

    return db.query(AuditLog).filter(or_(*filters)).all()


def delete_records_by_ids(db: Session, model, ids: set[str]) -> int:
    if not ids:
        return 0
    return db.query(model).filter(model.id.in_(ids)).delete(synchronize_session=False)


def print_summary(summary: CleanupSummary, confirmed: bool) -> None:
    mode = "CONFIRM" if confirmed else "DRY-RUN"
    print(f"Mode: {mode}")
    print("Scan summary:")
    print(f"  Products found: {summary.products_found}")
    print(f"  Tenants found: {summary.tenants_found}")
    print(f"  Product API keys found: {summary.api_keys_found}")
    print(f"  Related audit logs found: {summary.audit_logs_found}")
    print("Delete summary:")
    print(f"  Products deleted: {summary.products_deleted}")
    print(f"  Tenants deleted: {summary.tenants_deleted}")
    print(f"  Product API keys deleted: {summary.api_keys_deleted}")
    print(f"  Audit logs deleted: {summary.audit_logs_deleted}")
    total_deleted = (
        summary.products_deleted
        + summary.tenants_deleted
        + summary.api_keys_deleted
        + summary.audit_logs_deleted
    )
    print(f"  Records deleted (total): {total_deleted}")


def run_cleanup(confirm: bool) -> CleanupSummary:
    summary = CleanupSummary()

    db = SessionLocal()
    try:
        products = find_target_products(db)
        product_ids = {product.id for product in products}

        tenants = find_target_tenants(db, product_ids)
        tenant_ids = {tenant.id for tenant in tenants}

        api_keys = find_related_api_keys(db, product_ids)
        api_key_ids = {api_key.id for api_key in api_keys}

        audit_logs = find_related_audit_logs(db, product_ids, tenant_ids)
        audit_log_ids = {audit_log.id for audit_log in audit_logs}

        summary.products_found = len(product_ids)
        summary.tenants_found = len(tenant_ids)
        summary.api_keys_found = len(api_key_ids)
        summary.audit_logs_found = len(audit_log_ids)

        if confirm:
            # Delete dependents first to avoid FK issues where applicable.
            summary.api_keys_deleted = delete_records_by_ids(db, ProductApiKey, api_key_ids)
            summary.tenants_deleted = delete_records_by_ids(db, Tenant, tenant_ids)
            summary.audit_logs_deleted = delete_records_by_ids(db, AuditLog, audit_log_ids)
            summary.products_deleted = delete_records_by_ids(db, Product, product_ids)
            db.commit()
        else:
            db.rollback()

        return summary
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def main() -> int:
    args = parse_args()

    try:
        summary = run_cleanup(confirm=args.confirm)
    except Exception as exc:
        print(f"Error: cleanup failed: {exc}")
        return 1

    print_summary(summary, confirmed=args.confirm)

    if not args.confirm:
        print("No data was deleted. Re-run with --confirm to apply changes.")

    return 0


if __name__ == "__main__":
    sys.exit(main())

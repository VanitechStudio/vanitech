import enum
import uuid
from datetime import datetime, timezone

from sqlalchemy import BigInteger, DateTime, Enum as SqlEnum, ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class TenantStatus(str, enum.Enum):
    active = "active"
    suspended = "suspended"
    pending = "pending"


class TenantPlan(str, enum.Enum):
    trial = "trial"
    starter = "starter"
    business = "business"
    enterprise = "enterprise"


class TenantProvisionStatus(str, enum.Enum):
    pending = "pending"
    provisioning = "provisioning"
    active = "active"
    failed = "failed"


class Tenant(Base):
    __tablename__ = "tenants"
    __table_args__ = (
        UniqueConstraint("product_id", "slug", name="uq_tenants_product_slug"),
    )

    id: Mapped[str] = mapped_column(
        String(36),
        primary_key=True,
        default=lambda: str(uuid.uuid4()),
    )
    product_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("products.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    slug: Mapped[str] = mapped_column(String(128), nullable=False)
    subdomain: Mapped[str | None] = mapped_column(String(255), nullable=True)
    status: Mapped[TenantStatus] = mapped_column(
        SqlEnum(TenantStatus, name="tenant_status_enum"),
        nullable=False,
        default=TenantStatus.pending,
    )
    plan: Mapped[TenantPlan] = mapped_column(
        SqlEnum(TenantPlan, name="tenant_plan_enum"),
        nullable=False,
        default=TenantPlan.trial,
    )
    quota_bytes: Mapped[int] = mapped_column(
        BigInteger,
        nullable=False,
        default=0,
    )
    provision_status: Mapped[TenantProvisionStatus] = mapped_column(
        SqlEnum(TenantProvisionStatus, name="tenant_provision_status_enum"),
        nullable=False,
        default=TenantProvisionStatus.pending,
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utcnow,
        onupdate=utcnow,
    )

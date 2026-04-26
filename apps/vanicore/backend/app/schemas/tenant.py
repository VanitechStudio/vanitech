from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.tenant import TenantPlan, TenantProvisionStatus, TenantStatus


class TenantCreate(BaseModel):
    product_id: str = Field(min_length=1, max_length=36)
    name: str = Field(min_length=1, max_length=255)
    slug: str = Field(min_length=1, max_length=128)
    subdomain: str | None = Field(default=None, max_length=255)
    status: TenantStatus = TenantStatus.pending
    plan: TenantPlan = TenantPlan.trial
    quota_bytes: int = Field(default=0, ge=0)


class TenantPlanQuotaUpdate(BaseModel):
    plan: TenantPlan | None = None
    quota_bytes: int | None = Field(default=None, ge=0)


class TenantStatusUpdate(BaseModel):
    status: TenantStatus
    reason: str | None = Field(default=None, max_length=255)
    message: str | None = Field(default=None, max_length=1000)


class TenantRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    product_id: str
    name: str
    slug: str
    subdomain: str | None
    status: TenantStatus
    plan: TenantPlan
    quota_bytes: int
    provision_status: TenantProvisionStatus
    created_at: datetime
    updated_at: datetime

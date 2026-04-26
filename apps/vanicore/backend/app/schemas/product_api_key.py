from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class ProductApiKeyCreate(BaseModel):
    name: str = Field(min_length=1, max_length=255)


class ProductApiKeyRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    product_id: str
    name: str
    key_prefix: str
    is_active: bool
    created_at: datetime
    last_used_at: datetime | None
    revoked_at: datetime | None


class ProductApiKeyCreateResponse(BaseModel):
    raw_key: str
    api_key: ProductApiKeyRead

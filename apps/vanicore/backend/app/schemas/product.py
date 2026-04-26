from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator


class ProductCreate(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    code: str = Field(min_length=1, max_length=64)
    connector_type: str | None = Field(default=None, max_length=64)
    base_url: str = Field(min_length=1, max_length=512)
    public_url: str | None = Field(default=None, max_length=512)
    is_active: bool = True

    @field_validator("connector_type")
    @classmethod
    def validate_connector_type(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        if not normalized:
            raise ValueError("connector_type must not be empty")
        if normalized != normalized.lower():
            raise ValueError("connector_type must be lowercase")
        return normalized


class ProductRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    code: str
    connector_type: str
    base_url: str
    public_url: str | None
    is_active: bool
    created_at: datetime
    updated_at: datetime

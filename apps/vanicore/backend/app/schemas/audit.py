from datetime import datetime

from pydantic import BaseModel, ConfigDict


class AuditLogRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    actor_user_id: str | None
    action: str
    resource_type: str | None
    resource_id: str | None
    metadata_json: dict | None
    ip_address: str | None
    user_agent: str | None
    created_at: datetime

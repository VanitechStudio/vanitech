from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr

from app.models.user import GlobalRole


class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    email: EmailStr
    full_name: str
    global_role: GlobalRole
    is_active: bool
    created_at: datetime
    updated_at: datetime

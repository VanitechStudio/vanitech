from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps.auth import require_roles
from app.db.session import get_db
from app.models.audit_log import AuditLog
from app.models.user import GlobalRole, User
from app.schemas.audit import AuditLogRead


router = APIRouter(tags=["audit"])


@router.get("/audit", response_model=list[AuditLogRead])
def list_audit_logs(
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles(GlobalRole.super_admin, GlobalRole.admin)
    ),
):
    del current_user
    return db.query(AuditLog).order_by(AuditLog.created_at.desc()).all()

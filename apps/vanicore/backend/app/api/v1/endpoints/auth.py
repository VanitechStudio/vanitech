from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.api.deps.auth import get_current_user
from app.core.config import settings
from app.core.security import create_access_token, hash_password, verify_password
from app.db.session import get_db
from app.models.user import User
from app.schemas.auth import (
    ChangePasswordRequest,
    LoginRequest,
    MessageResponse,
    TokenResponse,
)
from app.services.auth_service import authenticate_user
from app.services.audit_service import log_audit_event


router = APIRouter(prefix="/auth", tags=["auth"])


def _client_ip(request: Request) -> str | None:
    return request.client.host if request.client else None


def _user_agent(request: Request) -> str | None:
    return request.headers.get("user-agent")


@router.post("/login", response_model=TokenResponse)
def login(
    payload: LoginRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> TokenResponse:
    normalized_email = str(payload.email).strip().lower()
    ip_address = _client_ip(request)
    user_agent = _user_agent(request)

    user = authenticate_user(db, email=normalized_email, password=payload.password)
    if user is None:
        try:
            log_audit_event(
                db,
                action="login_failed",
                metadata={"email": normalized_email},
                ip_address=ip_address,
                user_agent=user_agent,
            )
            db.commit()
        except Exception:
            db.rollback()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        try:
            log_audit_event(
                db,
                actor_user_id=user.id,
                action="login_failed",
                resource_type="user",
                resource_id=user.id,
                metadata={"reason": "inactive_user"},
                ip_address=ip_address,
                user_agent=user_agent,
            )
            db.commit()
        except Exception:
            db.rollback()
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Inactive user",
        )

    role = getattr(user.global_role, "value", str(user.global_role))
    try:
        log_audit_event(
            db,
            actor_user_id=user.id,
            action="login_success",
            resource_type="user",
            resource_id=user.id,
            metadata={"role": role},
            ip_address=ip_address,
            user_agent=user_agent,
        )
        db.commit()
    except Exception:
        db.rollback()

    access_token = create_access_token(
        subject=str(user.id),
        role=role,
        expires_delta=timedelta(minutes=settings.access_token_expire_minutes),
    )
    return TokenResponse(access_token=access_token)


@router.post("/change-password", response_model=MessageResponse)
def change_password(
    payload: ChangePasswordRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> MessageResponse:
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect",
        )

    if payload.new_password != payload.confirm_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password and confirm password do not match",
        )

    if payload.new_password == payload.current_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must be different from current password",
        )

    current_user.password_hash = hash_password(payload.new_password)

    try:
        log_audit_event(
            db,
            actor_user_id=current_user.id,
            action="password_changed",
            resource_type="user",
            resource_id=current_user.id,
            ip_address=_client_ip(request),
            user_agent=_user_agent(request),
        )
        db.commit()
    except Exception as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to change password",
        ) from exc

    return MessageResponse(message="Password changed successfully")

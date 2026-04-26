from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.api.deps.auth import require_roles
from app.db.session import get_db
from app.models.user import GlobalRole, User
from app.schemas.product_api_key import (
    ProductApiKeyCreate,
    ProductApiKeyCreateResponse,
    ProductApiKeyRead,
)
from app.services.product_api_key_service import (
    ProductApiKeyValidationError,
    create_product_api_key,
    list_product_api_keys,
    revoke_product_api_key,
)


router = APIRouter(tags=["product-api-keys"])


@router.post(
    "/products/{product_id}/api-keys",
    response_model=ProductApiKeyCreateResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_key(
    product_id: str,
    payload: ProductApiKeyCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles(GlobalRole.super_admin, GlobalRole.admin)
    ),
):
    try:
        record, raw_key = create_product_api_key(
            db,
            product_id,
            payload,
            actor_user_id=current_user.id,
            ip_address=request.client.host if request.client else None,
            user_agent=request.headers.get("user-agent"),
        )
    except ProductApiKeyValidationError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    return ProductApiKeyCreateResponse(
        raw_key=raw_key,
        api_key=ProductApiKeyRead.model_validate(record),
    )


@router.get("/products/{product_id}/api-keys", response_model=list[ProductApiKeyRead])
def list_keys(
    product_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles(GlobalRole.super_admin, GlobalRole.admin)
    ),
):
    del current_user

    try:
        return list_product_api_keys(db, product_id)
    except ProductApiKeyValidationError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.post("/product-api-keys/{key_id}/revoke", response_model=ProductApiKeyRead)
def revoke_key(
    key_id: str,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles(GlobalRole.super_admin, GlobalRole.admin)
    ),
):
    try:
        return revoke_product_api_key(
            db,
            key_id,
            actor_user_id=current_user.id,
            ip_address=request.client.host if request.client else None,
            user_agent=request.headers.get("user-agent"),
        )
    except ProductApiKeyValidationError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

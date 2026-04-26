from fastapi import APIRouter

from app.api.v1.endpoints import (
    audit,
    command,
    auth,
    connector_execution,
    monitoring,
    product,
    product_api_key,
    tenant,
)


api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(product.router)
api_router.include_router(tenant.router)
api_router.include_router(product_api_key.router)
api_router.include_router(audit.router)
api_router.include_router(command.router)
api_router.include_router(connector_execution.router)
api_router.include_router(monitoring.router)

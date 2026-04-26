from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import inspect, text

import app.connectors  # noqa: F401
from app.api.v1.router import api_router
from app.db.base import Base
from app.db.session import engine
from app.models.audit_log import AuditLog  # noqa: F401
from app.models.product_api_key import ProductApiKey  # noqa: F401
from app.models.product import Product  # noqa: F401
from app.models.tenant import Tenant  # noqa: F401
from app.models.user import User  # noqa: F401


def initialize_database() -> None:
    Base.metadata.create_all(bind=engine)
    ensure_schema_compatibility()


def ensure_schema_compatibility() -> None:
    with engine.begin() as connection:
        inspector = inspect(connection)
        dialect = connection.dialect.name

        if inspector.has_table("tenants"):
            tenant_columns = {column["name"] for column in inspector.get_columns("tenants")}
            if "provision_status" not in tenant_columns:
                if dialect == "postgresql":
                    connection.exec_driver_sql(
                        """
                        DO $$
                        BEGIN
                            IF NOT EXISTS (
                                SELECT 1 FROM pg_type WHERE typname = 'tenant_provision_status_enum'
                            ) THEN
                                CREATE TYPE tenant_provision_status_enum AS ENUM (
                                    'pending',
                                    'provisioning',
                                    'active',
                                    'failed'
                                );
                            END IF;
                        END
                        $$;
                        """
                    )
                    connection.exec_driver_sql(
                        """
                        ALTER TABLE tenants
                        ADD COLUMN IF NOT EXISTS provision_status tenant_provision_status_enum
                        NOT NULL
                        DEFAULT 'pending';
                        """
                    )
                else:
                    connection.exec_driver_sql(
                        """
                        ALTER TABLE tenants
                        ADD COLUMN provision_status VARCHAR(32) NOT NULL DEFAULT 'pending';
                        """
                    )

        if inspector.has_table("products"):
            product_columns = {column["name"] for column in inspector.get_columns("products")}
            if "connector_type" not in product_columns:
                if dialect == "postgresql":
                    connection.exec_driver_sql(
                        """
                        ALTER TABLE products
                        ADD COLUMN IF NOT EXISTS connector_type VARCHAR(64)
                        NOT NULL
                        DEFAULT 'dummy';
                        """
                    )
                else:
                    connection.exec_driver_sql(
                        """
                        ALTER TABLE products
                        ADD COLUMN connector_type VARCHAR(64) NOT NULL DEFAULT 'dummy';
                        """
                    )


@asynccontextmanager
async def lifespan(_: FastAPI):
    initialize_database()
    yield


app = FastAPI(title="VaniCore Backend", lifespan=lifespan)

allowed_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://192.168.1.20:5173",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router, prefix="/api/v1")


@app.get("/health/live")
def health_live():
    return {"status": "ok"}


@app.get("/health/ready")
def health_ready():
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Service not ready") from exc

    return {"status": "ready"}

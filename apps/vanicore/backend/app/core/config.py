from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    database_url: str
    secret_key: str
    access_token_expire_minutes: int = 60
    backend_cors_origins: str | None = None
    pecs_internal_base_url: str | None = None
    pecs_connector_api_key: str | None = None
    pecs_connector_product_code: str = "PECS"
    pecs_connector_timeout_seconds: float = 10.0
    environment: str = "dev"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
    )


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()

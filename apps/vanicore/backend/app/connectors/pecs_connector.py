import uuid
from typing import Any

from app.connectors.base import BaseConnector
from app.connectors.http_client import HTTPClient, HTTPClientError
from app.core.config import settings


DEFAULT_PECS_INTERNAL_BASE_URL = "http://pecs-backend:8000"


class PecsConnector(BaseConnector):
    def __init__(
        self,
        *,
        base_url: str | None = None,
        api_key: str | None = None,
        product_code: str | None = None,
        timeout: float | None = None,
        **kwargs,
    ):
        super().__init__(**kwargs)
        resolved_base_url = (
            (settings.pecs_internal_base_url or "").strip()
            or (base_url or "").strip()
            or DEFAULT_PECS_INTERNAL_BASE_URL
        )

        self.base_url = resolved_base_url.rstrip("/")
        self.api_key = (api_key or settings.pecs_connector_api_key or "").strip()
        if not self.api_key:
            raise ValueError("PECS connector API key is not configured")

        resolved_product_code = (
            product_code
            or settings.pecs_connector_product_code
            or "PECS"
        )
        self.product_code = resolved_product_code.strip().upper()
        self.timeout = timeout or settings.pecs_connector_timeout_seconds
        self.client = HTTPClient(base_url=self.base_url, timeout=self.timeout)

    def _build_headers(self, request_id: str) -> dict[str, str]:
        return {
            "Authorization": f"Bearer {self.api_key}",
            "X-VaniCore-Product-Code": self.product_code,
            "X-VaniCore-Request-Id": request_id,
        }

    def _normalize_request_id(self, request_id: str | None = None) -> str:
        normalized = (request_id or "").strip()
        if normalized:
            return normalized
        return str(uuid.uuid4())

    def _unwrap_internal_response(self, payload: dict[str, Any], request_id: str) -> dict[str, Any]:
        success = payload.get("success")
        if success is False:
            message = payload.get("message") or "PECS internal request failed"
            error_code = payload.get("error_code") or "pecs_internal_error"
            details = payload.get("details") or {}
            raise ValueError(
                f"{message} (error_code={error_code}, request_id={request_id}, details={details})"
            )

        data = payload.get("data")
        if data is None:
            data = {}

        response_message = payload.get("message")
        connector_result: dict[str, Any] = {
            "status": "ok",
            "request_id": payload.get("request_id", request_id),
        }
        if isinstance(response_message, str) and response_message.strip():
            connector_result["message"] = response_message.strip()

        if isinstance(data, dict):
            connector_result.update(data)
        else:
            connector_result["data"] = data
        return connector_result

    def _request(
        self,
        method: str,
        path: str,
        payload: dict[str, Any] | None = None,
        *,
        request_id: str | None = None,
    ) -> dict[str, Any]:
        normalized_request_id = self._normalize_request_id(request_id)
        headers = self._build_headers(normalized_request_id)

        try:
            if method == "GET":
                response = self.client.get(path, headers=headers)
            elif method == "POST":
                response = self.client.post(path, json=payload or {}, headers=headers)
            elif method == "PATCH":
                response = self.client.patch(path, json=payload or {}, headers=headers)
            else:
                raise ValueError(f"Unsupported method: {method}")
        except HTTPClientError as exc:
            raise ValueError(
                f"PECS connector request failed (method={method} path={path} request_id={normalized_request_id}): {exc}"
            ) from exc

        if not isinstance(response, dict):
            return {
                "status": "ok",
                "request_id": normalized_request_id,
                "data": response,
            }

        return self._unwrap_internal_response(response, normalized_request_id)

    def health(self, *, request_id: str | None = None) -> dict[str, Any]:
        return self._request("GET", "/api/v1/internal/health", request_id=request_id)

    def health_check(self):
        return self.health()

    def provision_tenant(
        self,
        payload: dict[str, Any],
        *,
        request_id: str | None = None,
    ) -> dict[str, Any]:
        return self._request(
            "POST",
            "/api/v1/internal/tenants/provision",
            payload=payload,
            request_id=request_id,
        )

    def create_tenant(self, data):
        if not isinstance(data, dict):
            raise ValueError("Tenant payload must be an object")
        return self.provision_tenant(data)

    def suspend_tenant(
        self,
        vanicore_tenant_id: str,
        payload: dict[str, Any] | None = None,
        *,
        request_id: str | None = None,
    ) -> dict[str, Any]:
        return self._request(
            "POST",
            f"/api/v1/internal/tenants/{vanicore_tenant_id}/suspend",
            payload=payload or {},
            request_id=request_id,
        )

    def reactivate_tenant(
        self,
        vanicore_tenant_id: str,
        *,
        request_id: str | None = None,
    ) -> dict[str, Any]:
        return self._request(
            "POST",
            f"/api/v1/internal/tenants/{vanicore_tenant_id}/reactivate",
            payload={},
            request_id=request_id,
        )

    def update_plan(
        self,
        vanicore_tenant_id: str,
        payload: dict[str, Any],
        *,
        request_id: str | None = None,
    ) -> dict[str, Any]:
        return self._request(
            "PATCH",
            f"/api/v1/internal/tenants/{vanicore_tenant_id}/plan",
            payload=payload,
            request_id=request_id,
        )

    def get_usage(
        self,
        vanicore_tenant_id: str,
        *,
        request_id: str | None = None,
    ) -> dict[str, Any]:
        return self._request(
            "GET",
            f"/api/v1/internal/tenants/{vanicore_tenant_id}/usage",
            request_id=request_id,
        )

    def deprovision_tenant(
        self,
        vanicore_tenant_id: str,
        *,
        request_id: str | None = None,
    ) -> dict[str, Any]:
        return self._request(
            "POST",
            f"/api/v1/internal/tenants/{vanicore_tenant_id}/deprovision",
            payload={},
            request_id=request_id,
        )

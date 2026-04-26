import requests


class HTTPClientError(Exception):
    pass


class HTTPClient:
    def __init__(
        self,
        base_url: str,
        api_key: str | None = None,
        timeout: float = 10.0,
        default_headers: dict[str, str] | None = None,
    ):
        self.base_url = base_url.rstrip("/")
        self.api_key = api_key
        self.timeout = timeout
        self.default_headers = default_headers or {}

    def get(self, path: str, headers: dict[str, str] | None = None):
        return self._request("GET", path, headers=headers)

    def post(self, path: str, json: dict, headers: dict[str, str] | None = None):
        return self._request("POST", path, json=json, headers=headers)

    def patch(self, path: str, json: dict, headers: dict[str, str] | None = None):
        return self._request("PATCH", path, json=json, headers=headers)

    def _request(
        self,
        method: str,
        path: str,
        json: dict | None = None,
        headers: dict[str, str] | None = None,
    ):
        url = self._build_url(path)
        request_headers = self._build_headers(headers)

        try:
            response = requests.request(
                method=method,
                url=url,
                headers=request_headers,
                json=json,
                timeout=self.timeout,
            )
            response.raise_for_status()
        except requests.Timeout as exc:
            raise HTTPClientError(f"Request timed out: {method} {url}") from exc
        except requests.HTTPError as exc:
            response = exc.response
            status_code = response.status_code if response is not None else "unknown"
            response_text = ""
            if response is not None and response.text:
                response_text = response.text.strip()
            detail = (
                f"Request failed: {method} {url} ({status_code})"
                + (f": {response_text}" if response_text else "")
            )
            raise HTTPClientError(detail) from exc
        except requests.RequestException as exc:
            raise HTTPClientError(f"Request failed: {method} {url}: {exc}") from exc

        if not response.content:
            return {}

        try:
            return response.json()
        except ValueError:
            return {"raw": response.text}

    def _build_url(self, path: str) -> str:
        normalized_path = path if path.startswith("/") else f"/{path}"
        return f"{self.base_url}{normalized_path}"

    def _build_headers(self, headers: dict[str, str] | None = None) -> dict[str, str]:
        resolved_headers: dict[str, str] = dict(self.default_headers)
        if self.api_key:
            resolved_headers["X-VANICORE-KEY"] = self.api_key
        if headers:
            resolved_headers.update(headers)
        return resolved_headers

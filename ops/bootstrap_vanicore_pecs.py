#!/usr/bin/env python3
"""
Safe bootstrap utility for VaniCore -> PECS hybrid internal API key setup.

Key properties:
- Never blindly overwrites env files.
- Backs up each env file before editing.
- Idempotent env upserts.
- Masks secrets in logs.
- Fails fast on missing paths/services.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import re
import shutil
import subprocess
import sys
import textwrap
import urllib.error
import urllib.request
import uuid
from dataclasses import dataclass
from pathlib import Path
from typing import Any


DEFAULT_PRODUCT_NAME = "PECS"
DEFAULT_PRODUCT_CODE = "PECS"
DEFAULT_CONNECTOR_TYPE = "pecs"
DEFAULT_API_KEY_NAME = "PECS Internal Connector"

DEFAULT_PECS_PRODUCT_CODE = "PECS"
DEFAULT_PECS_TIMEOUT_SECONDS = "10"
DEFAULT_ENVIRONMENT = "dev"

ENV_ASSIGNMENT_PATTERN = re.compile(r"^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$")
PS_TABLE_SPLIT_PATTERN = re.compile(r"\s{2,}")
SUPPORTED_COMPOSE_FILES = (
    "docker-compose.yml",
    "docker-compose.yaml",
    "compose.yml",
    "compose.yaml",
)

SCRIPT_PATH = Path(__file__).resolve()
REPO_ROOT = SCRIPT_PATH.parents[1]
DEFAULT_PECS_ENV_PATH = REPO_ROOT / "apps" / "pecs" / "backend" / ".env"
DEFAULT_VANICORE_ENV_PATH = REPO_ROOT / "apps" / "vanicore" / "backend" / ".env"
DEFAULT_PECS_COMPOSE_DIR = REPO_ROOT / "apps" / "pecs" / "infra"


class BootstrapError(Exception):
    pass


@dataclass
class BootstrapConfig:
    vanicore_api_url: str
    vanicore_admin_email: str
    vanicore_admin_password: str
    pecs_base_url: str
    pecs_env_path: Path
    vanicore_env_path: Path
    pecs_compose_dir: Path
    pecs_compose_service_name: str
    vanicore_restart_command: str | None
    execute_vanicore_restart: bool
    force_rotate_key: bool


def log(message: str) -> None:
    print(f"[bootstrap] {message}")


def fail(message: str) -> None:
    raise BootstrapError(message)


def mask_secret(secret: str | None) -> str:
    value = (secret or "").strip()
    if not value:
        return "<empty>"
    if len(value) <= 8:
        return "*" * len(value)
    return f"{value[:4]}...{value[-4:]}"


def normalize_base_url(url: str, field_name: str) -> str:
    normalized = (url or "").strip().rstrip("/")
    if not normalized:
        fail(f"{field_name} is required")
    return normalized


def require_file(path_value: str, field_name: str) -> Path:
    if not (path_value or "").strip():
        fail(f"{field_name} is required")
    path = Path(path_value).expanduser().resolve()
    if not path.exists():
        fail(f"{field_name} does not exist: {path}")
    if not path.is_file():
        fail(f"{field_name} must be a file: {path}")
    return path


def require_dir(path_value: str, field_name: str) -> Path:
    if not (path_value or "").strip():
        fail(f"{field_name} is required")
    path = Path(path_value).expanduser().resolve()
    if not path.exists():
        fail(f"{field_name} does not exist: {path}")
    if not path.is_dir():
        fail(f"{field_name} must be a directory: {path}")
    return path


def ensure_compose_file_exists(compose_dir: Path) -> None:
    for filename in SUPPORTED_COMPOSE_FILES:
        if (compose_dir / filename).exists():
            return
    fail(
        "No docker compose file found in "
        f"{compose_dir}. Expected one of: {', '.join(SUPPORTED_COMPOSE_FILES)}"
    )


def run_command(command: list[str], *, cwd: Path | None = None) -> str:
    try:
        completed = subprocess.run(
            command,
            cwd=str(cwd) if cwd else None,
            capture_output=True,
            text=True,
            check=False,
        )
    except FileNotFoundError as exc:
        fail(f"Command not found: {command[0]}")  # pragma: no cover
        raise exc  # unreachable

    if completed.returncode != 0:
        stderr = (completed.stderr or "").strip()
        stdout = (completed.stdout or "").strip()
        details = stderr or stdout or "unknown command error"
        fail(f"Command failed ({' '.join(command)}): {details}")

    return (completed.stdout or "").strip()


def run_shell_command(command: str, *, cwd: Path | None = None) -> str:
    completed = subprocess.run(
        command,
        cwd=str(cwd) if cwd else None,
        shell=True,
        executable="/bin/bash",
        capture_output=True,
        text=True,
        check=False,
    )
    if completed.returncode != 0:
        stderr = (completed.stderr or "").strip()
        stdout = (completed.stdout or "").strip()
        details = stderr or stdout or "unknown shell error"
        fail(f"Shell command failed ({command}): {details}")
    return (completed.stdout or "").strip()


def check_pecs_compose_service(compose_dir: Path, service_name: str) -> None:
    if not service_name.strip():
        fail("PECS_COMPOSE_SERVICE_NAME is required")

    ensure_compose_file_exists(compose_dir)
    run_command(["docker", "compose", "version"], cwd=compose_dir)

    # Required by repo convention: detect available services through
    # `docker compose ps` before restart.
    ps_output = run_command(["docker", "compose", "ps"], cwd=compose_dir)
    detected_services = parse_services_from_compose_ps(ps_output)

    if detected_services:
        log(
            "Detected compose services from `docker compose ps`: "
            f"{', '.join(sorted(detected_services))}"
        )
        if service_name not in detected_services:
            fail(
                "PECS_COMPOSE_SERVICE_NAME not found in `docker compose ps` output. "
                f"Expected '{service_name}', detected: {', '.join(sorted(detected_services))}"
            )
        return

    log(
        "No active services detected from `docker compose ps`; "
        "falling back to configured services for validation."
    )
    config_services_output = run_command(
        ["docker", "compose", "config", "--services"],
        cwd=compose_dir,
    )
    configured_services = {
        line.strip()
        for line in config_services_output.splitlines()
        if line.strip()
    }
    if service_name not in configured_services:
        fail(
            "PECS_COMPOSE_SERVICE_NAME not found in compose configuration. "
            f"Expected '{service_name}', configured: {', '.join(sorted(configured_services)) or 'none'}"
        )


def parse_services_from_compose_ps(output: str) -> set[str]:
    services: set[str] = set()
    lines = [line.rstrip() for line in output.splitlines() if line.strip()]
    if not lines:
        return services

    header_index = -1
    header_columns: list[str] = []
    for index, line in enumerate(lines):
        upper_line = line.upper()
        if "SERVICE" in upper_line and "NAME" in upper_line:
            header_index = index
            header_columns = [
                column.strip().upper()
                for column in PS_TABLE_SPLIT_PATTERN.split(line.strip())
                if column.strip()
            ]
            break

    if header_index == -1:
        return services

    try:
        service_col_index = header_columns.index("SERVICE")
    except ValueError:
        return services

    for row_line in lines[header_index + 1 :]:
        if row_line.lstrip().startswith("-"):
            continue
        row_columns = [
            column.strip()
            for column in PS_TABLE_SPLIT_PATTERN.split(row_line.strip())
            if column.strip()
        ]
        if len(row_columns) <= service_col_index:
            continue
        services.add(row_columns[service_col_index])

    return services


def parse_env_values(path: Path) -> dict[str, str]:
    result: dict[str, str] = {}
    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.rstrip("\n")
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        match = ENV_ASSIGNMENT_PATTERN.match(line)
        if not match:
            continue
        key = match.group(1).strip()
        raw_value = match.group(2).strip()
        normalized_value = raw_value.strip().strip("\"'")
        result[key] = normalized_value
    return result


def backup_file(path: Path) -> Path:
    timestamp = dt.datetime.now(dt.timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    backup_path = path.with_name(f"{path.name}.bak.{timestamp}")
    shutil.copy2(path, backup_path)
    return backup_path


def upsert_env_values(path: Path, updates: dict[str, str]) -> tuple[bool, Path | None]:
    original_text = path.read_text(encoding="utf-8")
    lines = original_text.splitlines()
    updated_lines = list(lines)

    key_to_index: dict[str, int] = {}
    for idx, line in enumerate(updated_lines):
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        match = ENV_ASSIGNMENT_PATTERN.match(line)
        if not match:
            continue
        key_to_index[match.group(1).strip()] = idx

    modified = False
    for key, value in updates.items():
        rendered = f"{key}={value}"
        if key in key_to_index:
            line_index = key_to_index[key]
            if updated_lines[line_index] != rendered:
                updated_lines[line_index] = rendered
                modified = True

    missing_keys = [key for key in updates.keys() if key not in key_to_index]
    if missing_keys:
        if updated_lines and updated_lines[-1].strip():
            updated_lines.append("")
        for key in missing_keys:
            updated_lines.append(f"{key}={updates[key]}")
        modified = True

    if not modified:
        return False, None

    backup_path = backup_file(path)
    new_text = "\n".join(updated_lines)
    if original_text.endswith("\n"):
        new_text += "\n"
    path.write_text(new_text, encoding="utf-8")
    return True, backup_path


def extract_error_message(payload: Any, fallback: str) -> str:
    if isinstance(payload, dict):
        detail = payload.get("detail")
        if isinstance(detail, str) and detail.strip():
            return detail.strip()
        message = payload.get("message")
        if isinstance(message, str) and message.strip():
            return message.strip()
        error_code = payload.get("error_code")
        if isinstance(error_code, str) and error_code.strip():
            return error_code.strip()
    if isinstance(payload, str) and payload.strip():
        return payload.strip()
    return fallback


def request_json(
    method: str,
    url: str,
    *,
    headers: dict[str, str] | None = None,
    payload: dict[str, Any] | None = None,
    timeout: float = 20.0,
) -> Any:
    body: bytes | None = None
    request_headers = dict(headers or {})

    if payload is not None:
        body = json.dumps(payload).encode("utf-8")
        request_headers.setdefault("Content-Type", "application/json")

    req = urllib.request.Request(
        url=url,
        data=body,
        method=method.upper(),
        headers=request_headers,
    )

    try:
        with urllib.request.urlopen(req, timeout=timeout) as response:
            response_body = response.read().decode("utf-8")
    except urllib.error.HTTPError as exc:
        raw = exc.read().decode("utf-8", errors="replace")
        parsed: Any
        try:
            parsed = json.loads(raw) if raw else {}
        except json.JSONDecodeError:
            parsed = raw
        error_message = extract_error_message(
            parsed,
            fallback=f"HTTP {exc.code} error",
        )
        fail(f"{method.upper()} {url} failed: {error_message}")
    except urllib.error.URLError as exc:
        fail(f"{method.upper()} {url} failed: {exc.reason}")

    if not response_body:
        return {}

    try:
        return json.loads(response_body)
    except json.JSONDecodeError:
        fail(f"{method.upper()} {url} returned non-JSON response")
    return {}  # unreachable


def build_auth_headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def login_to_vanicore(api_url: str, email: str, password: str) -> str:
    login_url = f"{api_url}/api/v1/auth/login"
    response = request_json(
        "POST",
        login_url,
        payload={"email": email, "password": password},
    )
    token = ""
    if isinstance(response, dict):
        token = str(response.get("access_token") or "").strip()
    if not token:
        fail("VaniCore login response did not include access_token")
    return token


def list_products(api_url: str, token: str) -> list[dict[str, Any]]:
    products_url = f"{api_url}/api/v1/products"
    response = request_json(
        "GET",
        products_url,
        headers=build_auth_headers(token),
    )
    if not isinstance(response, list):
        fail("Unexpected products response format from VaniCore")
    return [item for item in response if isinstance(item, dict)]


def normalize_product_code(value: str) -> str:
    return value.strip().upper()


def ensure_pecs_product(
    *,
    api_url: str,
    token: str,
    pecs_base_url: str,
) -> dict[str, Any]:
    normalized_base_url = normalize_base_url(pecs_base_url, "PECS_BASE_URL")
    products = list_products(api_url, token)

    product = next(
        (
            item
            for item in products
            if normalize_product_code(str(item.get("code", ""))) == DEFAULT_PRODUCT_CODE
        ),
        None,
    )

    if product is not None:
        existing_connector_type = str(product.get("connector_type", "")).strip().lower()
        existing_base_url = normalize_base_url(
            str(product.get("base_url", "")),
            "Existing product base_url",
        )
        if existing_connector_type != DEFAULT_CONNECTOR_TYPE:
            fail(
                "Existing PECS product connector_type mismatch. "
                f"Expected '{DEFAULT_CONNECTOR_TYPE}', found '{existing_connector_type}'."
            )
        if existing_base_url != normalized_base_url:
            fail(
                "Existing PECS product base_url mismatch. "
                f"Expected '{normalized_base_url}', found '{existing_base_url}'."
            )
        return product

    create_url = f"{api_url}/api/v1/products"
    create_payload = {
        "name": DEFAULT_PRODUCT_NAME,
        "code": DEFAULT_PRODUCT_CODE,
        "connector_type": DEFAULT_CONNECTOR_TYPE,
        "base_url": normalized_base_url,
        "public_url": None,
        "is_active": True,
    }
    created = request_json(
        "POST",
        create_url,
        headers=build_auth_headers(token),
        payload=create_payload,
    )
    if not isinstance(created, dict):
        fail("Unexpected create product response from VaniCore")
    return created


def create_product_api_key(api_url: str, token: str, product_id: str) -> str:
    create_url = f"{api_url}/api/v1/products/{product_id}/api-keys"
    response = request_json(
        "POST",
        create_url,
        headers=build_auth_headers(token),
        payload={"name": DEFAULT_API_KEY_NAME},
    )
    if not isinstance(response, dict):
        fail("Unexpected create API key response from VaniCore")

    raw_key = str(response.get("raw_key") or "").strip()
    if not raw_key:
        fail("VaniCore API key creation response did not include raw_key")
    return raw_key


def health_check_pecs_internal(
    pecs_base_url: str,
    api_key: str,
    *,
    timeout: float = 20.0,
) -> dict[str, Any]:
    request_id = f"bootstrap-{uuid.uuid4().hex[:12]}"
    health_url = f"{pecs_base_url}/api/v1/internal/health"
    headers = {
        "Authorization": f"Bearer {api_key}",
        "X-VaniCore-Product-Code": DEFAULT_PECS_PRODUCT_CODE,
        "X-VaniCore-Request-Id": request_id,
    }
    response = request_json("GET", health_url, headers=headers, timeout=timeout)
    if not isinstance(response, dict):
        fail("Unexpected PECS health response format")

    success = bool(response.get("success"))
    if not success:
        message = extract_error_message(response, "PECS internal health check failed")
        fail(f"PECS internal health check failed: {message}")

    data = response.get("data")
    if not isinstance(data, dict):
        fail("PECS internal health response missing data object")

    status_value = str(data.get("status") or "").strip().lower()
    if status_value != "healthy":
        fail(f"PECS internal health reported non-healthy status: {status_value or 'unknown'}")

    return response


def print_next_steps(
    *,
    vanicore_restart_command: str | None,
    execute_vanicore_restart: bool,
    env_changed: bool,
    key_rotated: bool,
) -> None:
    print()
    print("Next steps:")
    print("1. Verify VaniCore tenant provisioning with product code PECS from the UI or API.")
    print("2. Confirm PECS internal endpoint calls are visible in PECS logs (request_id correlation).")
    if vanicore_restart_command:
        if execute_vanicore_restart:
            print("3. VaniCore restart command was executed by this script.")
        else:
            print("3. Restart VaniCore manually to load .env changes:")
            print(f"   {vanicore_restart_command}")
    if not env_changed:
        print("4. No .env updates were required (already synchronized).")
    if key_rotated:
        print("5. API key was rotated. Update any external secret stores if you mirror these values.")


def load_config_from_args() -> BootstrapConfig:
    parser = argparse.ArgumentParser(
        description="Safe bootstrap for VaniCore -> PECS hybrid API key setup.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=textwrap.dedent(
            """
            You can pass values by flag or by env var:
              --vanicore-api-url / VANICORE_API_URL
              --vanicore-admin-email / VANICORE_ADMIN_EMAIL
              --vanicore-admin-password / VANICORE_ADMIN_PASSWORD
              --pecs-base-url / PECS_BASE_URL
              --pecs-env-path / PECS_ENV_PATH (default: apps/pecs/backend/.env)
              --vanicore-env-path / VANICORE_ENV_PATH (default: apps/vanicore/backend/.env)
              --pecs-compose-dir / PECS_COMPOSE_DIR (default: apps/pecs/infra)
              --pecs-compose-service-name / PECS_COMPOSE_SERVICE_NAME
              --vanicore-restart-command / VANICORE_RESTART_COMMAND
            """
        ),
    )

    parser.add_argument("--vanicore-api-url", default=os.getenv("VANICORE_API_URL"))
    parser.add_argument("--vanicore-admin-email", default=os.getenv("VANICORE_ADMIN_EMAIL"))
    parser.add_argument(
        "--vanicore-admin-password",
        default=os.getenv("VANICORE_ADMIN_PASSWORD"),
    )
    parser.add_argument("--pecs-base-url", default=os.getenv("PECS_BASE_URL"))
    parser.add_argument(
        "--pecs-env-path",
        default=os.getenv("PECS_ENV_PATH") or str(DEFAULT_PECS_ENV_PATH),
    )
    parser.add_argument(
        "--vanicore-env-path",
        default=os.getenv("VANICORE_ENV_PATH") or str(DEFAULT_VANICORE_ENV_PATH),
    )
    parser.add_argument(
        "--pecs-compose-dir",
        default=os.getenv("PECS_COMPOSE_DIR") or str(DEFAULT_PECS_COMPOSE_DIR),
    )
    parser.add_argument(
        "--pecs-compose-service-name",
        default=os.getenv("PECS_COMPOSE_SERVICE_NAME"),
    )
    parser.add_argument(
        "--vanicore-restart-command",
        default=os.getenv("VANICORE_RESTART_COMMAND"),
    )
    parser.add_argument(
        "--execute-vanicore-restart",
        action="store_true",
        help="Execute VANICORE_RESTART_COMMAND. Without this flag the command is only printed.",
    )
    parser.add_argument(
        "--force-rotate-key",
        action="store_true",
        help="Always create a new VaniCore API key even if existing env key is valid.",
    )

    args = parser.parse_args()

    required_fields = {
        "VANICORE_API_URL": args.vanicore_api_url,
        "VANICORE_ADMIN_EMAIL": args.vanicore_admin_email,
        "VANICORE_ADMIN_PASSWORD": args.vanicore_admin_password,
        "PECS_BASE_URL": args.pecs_base_url,
        "PECS_COMPOSE_SERVICE_NAME": args.pecs_compose_service_name,
    }
    missing = [key for key, value in required_fields.items() if not (value or "").strip()]
    if missing:
        fail(f"Missing required input(s): {', '.join(missing)}")

    return BootstrapConfig(
        vanicore_api_url=normalize_base_url(args.vanicore_api_url, "VANICORE_API_URL"),
        vanicore_admin_email=str(args.vanicore_admin_email).strip(),
        vanicore_admin_password=str(args.vanicore_admin_password),
        pecs_base_url=normalize_base_url(args.pecs_base_url, "PECS_BASE_URL"),
        pecs_env_path=require_file(str(args.pecs_env_path), "PECS_ENV_PATH"),
        vanicore_env_path=require_file(str(args.vanicore_env_path), "VANICORE_ENV_PATH"),
        pecs_compose_dir=require_dir(str(args.pecs_compose_dir), "PECS_COMPOSE_DIR"),
        pecs_compose_service_name=str(args.pecs_compose_service_name).strip(),
        vanicore_restart_command=(
            str(args.vanicore_restart_command).strip()
            if (args.vanicore_restart_command or "").strip()
            else None
        ),
        execute_vanicore_restart=bool(args.execute_vanicore_restart),
        force_rotate_key=bool(args.force_rotate_key),
    )


def main() -> int:
    try:
        config = load_config_from_args()

        log("Running preflight checks...")
        check_pecs_compose_service(
            config.pecs_compose_dir,
            config.pecs_compose_service_name,
        )
        log("Preflight checks passed.")

        log("Logging in to VaniCore admin API...")
        token = login_to_vanicore(
            config.vanicore_api_url,
            config.vanicore_admin_email,
            config.vanicore_admin_password,
        )
        log("VaniCore login succeeded.")

        log("Ensuring PECS product exists in VaniCore...")
        product = ensure_pecs_product(
            api_url=config.vanicore_api_url,
            token=token,
            pecs_base_url=config.pecs_base_url,
        )
        product_id = str(product.get("id") or "").strip()
        if not product_id:
            fail("PECS product response is missing id")
        log(f"Using VaniCore product id: {product_id}")

        pecs_env_values = parse_env_values(config.pecs_env_path)
        vanicore_env_values = parse_env_values(config.vanicore_env_path)
        existing_pecs_key = (pecs_env_values.get("VANICORE_INTERNAL_API_KEY") or "").strip()
        existing_vanicore_key = (vanicore_env_values.get("PECS_CONNECTOR_API_KEY") or "").strip()

        key_to_use = ""
        key_rotated = False

        if not config.force_rotate_key and existing_pecs_key and existing_vanicore_key:
            if existing_pecs_key == existing_vanicore_key:
                log(
                    "Existing synchronized key found in env files "
                    f"({mask_secret(existing_pecs_key)}). Verifying health..."
                )
                try:
                    health_check_pecs_internal(config.pecs_base_url, existing_pecs_key)
                    key_to_use = existing_pecs_key
                    log("Existing key is valid. Rotation skipped (idempotent path).")
                except BootstrapError as exc:
                    log(f"Existing key health check failed: {exc}. Rotating key...")
            else:
                log(
                    "Existing env keys are inconsistent "
                    f"(PECS={mask_secret(existing_pecs_key)}, "
                    f"VaniCore={mask_secret(existing_vanicore_key)}). Rotating key..."
                )

        if not key_to_use:
            log("Creating a new VaniCore product API key for PECS...")
            key_to_use = create_product_api_key(
                config.vanicore_api_url,
                token,
                product_id,
            )
            key_rotated = True
            log(f"Created new key: {mask_secret(key_to_use)}")

        pecs_updates = {
            "VANICORE_INTERNAL_API_KEY": key_to_use,
            "VANICORE_PRODUCT_CODE": DEFAULT_PECS_PRODUCT_CODE,
        }
        vanicore_updates = {
            "PECS_CONNECTOR_API_KEY": key_to_use,
            "PECS_CONNECTOR_PRODUCT_CODE": DEFAULT_PECS_PRODUCT_CODE,
            "PECS_CONNECTOR_TIMEOUT_SECONDS": DEFAULT_PECS_TIMEOUT_SECONDS,
            "ENVIRONMENT": DEFAULT_ENVIRONMENT,
        }

        log(f"Applying safe env updates to {config.pecs_env_path}...")
        pecs_changed, pecs_backup = upsert_env_values(config.pecs_env_path, pecs_updates)
        if pecs_changed:
            log(f"Updated PECS env file (backup: {pecs_backup})")
        else:
            log("PECS env file already in desired state.")

        log(f"Applying safe env updates to {config.vanicore_env_path}...")
        vanicore_changed, vanicore_backup = upsert_env_values(
            config.vanicore_env_path,
            vanicore_updates,
        )
        if vanicore_changed:
            log(f"Updated VaniCore env file (backup: {vanicore_backup})")
        else:
            log("VaniCore env file already in desired state.")

        env_changed = bool(pecs_changed or vanicore_changed)

        if env_changed:
            log(
                "Restarting PECS service via docker compose "
                f"({config.pecs_compose_service_name})..."
            )
            run_command(
                ["docker", "compose", "restart", config.pecs_compose_service_name],
                cwd=config.pecs_compose_dir,
            )
            log("PECS restart completed.")
        else:
            log("No env change detected. Skipping PECS restart.")

        if config.vanicore_restart_command:
            if config.execute_vanicore_restart:
                log("Executing VaniCore restart command...")
                run_shell_command(config.vanicore_restart_command)
                log("VaniCore restart command completed.")
            else:
                log("VANICORE_RESTART_COMMAND provided but not executed (safe default).")
                log(f"Run manually: {config.vanicore_restart_command}")

        log("Testing PECS internal health with synchronized key...")
        health_response = health_check_pecs_internal(config.pecs_base_url, key_to_use)
        health_data = health_response.get("data") if isinstance(health_response, dict) else {}
        log(
            "PECS health passed. "
            f"product_code={health_data.get('product_code')} "
            f"service={health_data.get('service')} status={health_data.get('status')}"
        )
        log(f"Active key in use (masked): {mask_secret(key_to_use)}")

        print()
        print("Bootstrap completed successfully.")
        print(f"- Product: {DEFAULT_PRODUCT_CODE} (id={product_id})")
        print(f"- API key synced: {mask_secret(key_to_use)}")
        print(f"- PECS health: PASSED ({health_data})")
        print_next_steps(
            vanicore_restart_command=config.vanicore_restart_command,
            execute_vanicore_restart=config.execute_vanicore_restart,
            env_changed=env_changed,
            key_rotated=key_rotated,
        )
        return 0

    except BootstrapError as exc:
        log(f"ERROR: {exc}")
        return 1
    except KeyboardInterrupt:
        log("Interrupted by user.")
        return 130


if __name__ == "__main__":
    sys.exit(main())

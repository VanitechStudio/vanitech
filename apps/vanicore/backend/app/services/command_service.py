from __future__ import annotations

import subprocess
from typing import Literal, TypedDict


SERVICE_NAME = "vanicore-backend"
SWARM_SERVICE_NAME = "vanicore_backend"
CONTAINER_NAME = "vanicore-backend"
MISSING_TARGET_MESSAGE = (
    "No managed Docker Swarm service or local Docker container found for "
    "vanicore-backend"
)


RuntimeType = Literal["docker-swarm", "docker-container", "unmanaged"]


class CommandExecutionError(Exception):
    pass


class ManagedTargetNotFoundError(CommandExecutionError):
    pass


class ServiceStatusPayload(TypedDict, total=False):
    service: str
    runtime: RuntimeType
    status: str
    message: str
    swarm_service: str
    container_name: str


class RestartResult(TypedDict):
    runtime: RuntimeType
    target: str


def get_service_status() -> ServiceStatusPayload:
    if _swarm_service_exists():
        return {
            "service": SERVICE_NAME,
            "runtime": "docker-swarm",
            "swarm_service": SWARM_SERVICE_NAME,
            "status": _get_swarm_status(),
        }

    if _container_exists():
        return {
            "service": SERVICE_NAME,
            "runtime": "docker-container",
            "container_name": CONTAINER_NAME,
            "status": _get_container_status(),
        }

    return {
        "service": SERVICE_NAME,
        "runtime": "unmanaged",
        "status": "not_found",
        "message": "No Docker Swarm service or local Docker container found",
    }


def restart_backend() -> RestartResult:
    if _swarm_service_exists():
        _run_command(["docker", "service", "update", "--force", SWARM_SERVICE_NAME], check=True)
        return {
            "runtime": "docker-swarm",
            "target": SWARM_SERVICE_NAME,
        }

    if _container_exists():
        _run_command(["docker", "restart", CONTAINER_NAME], check=True)
        return {
            "runtime": "docker-container",
            "target": CONTAINER_NAME,
        }

    raise ManagedTargetNotFoundError(MISSING_TARGET_MESSAGE)


def _swarm_service_exists() -> bool:
    result = _run_command(["docker", "service", "inspect", SWARM_SERVICE_NAME], check=False)
    return result is not None and result.returncode == 0


def _container_exists() -> bool:
    result = _run_command(["docker", "inspect", CONTAINER_NAME], check=False)
    return result is not None and result.returncode == 0


def _get_swarm_status() -> str:
    result = _run_command(
        ["docker", "service", "ps", SWARM_SERVICE_NAME, "--format", "{{.CurrentState}}"],
        check=False,
    )
    if result is None or result.returncode != 0:
        return "unknown"

    states = [line.strip().lower() for line in result.stdout.splitlines() if line.strip()]
    if not states:
        return "unknown"

    if any(state.startswith("running") for state in states):
        return "running"

    return "not_running"


def _get_container_status() -> str:
    result = _run_command(
        ["docker", "inspect", CONTAINER_NAME, "--format", "{{.State.Status}}"],
        check=False,
    )
    if result is None or result.returncode != 0:
        return "unknown"

    status_value = result.stdout.strip().lower()
    if status_value in {"running", "exited"}:
        return status_value

    return "unknown"


def _run_command(command: list[str], *, check: bool) -> subprocess.CompletedProcess[str] | None:
    try:
        completed = subprocess.run(
            command,
            check=False,
            capture_output=True,
            text=True,
        )
    except FileNotFoundError:
        return None

    if check and completed.returncode != 0:
        raise CommandExecutionError("Docker command execution failed")

    return completed

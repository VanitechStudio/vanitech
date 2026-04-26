#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PY_SCRIPT="${SCRIPT_DIR}/bootstrap_vanicore_pecs.py"

if [[ ! -f "${PY_SCRIPT}" ]]; then
  echo "[bootstrap] ERROR: Missing ${PY_SCRIPT}" >&2
  exit 1
fi

required_vars=(
  VANICORE_API_URL
  VANICORE_ADMIN_EMAIL
  VANICORE_ADMIN_PASSWORD
  PECS_BASE_URL
  PECS_COMPOSE_SERVICE_NAME
)

for var_name in "${required_vars[@]}"; do
  if [[ -z "${!var_name:-}" ]]; then
    echo "[bootstrap] ERROR: ${var_name} is required." >&2
    exit 1
  fi
done

PECS_ENV_PATH="${PECS_ENV_PATH:-/home/vawriel/vanitech/apps/pecs/backend/.env}"
VANICORE_ENV_PATH="${VANICORE_ENV_PATH:-/home/vawriel/vanitech/apps/vanicore/backend/.env}"
PECS_COMPOSE_DIR="${PECS_COMPOSE_DIR:-/home/vawriel/vanitech/apps/pecs/infra}"

args=(
  --vanicore-api-url "${VANICORE_API_URL}"
  --vanicore-admin-email "${VANICORE_ADMIN_EMAIL}"
  --vanicore-admin-password "${VANICORE_ADMIN_PASSWORD}"
  --pecs-base-url "${PECS_BASE_URL}"
  --pecs-env-path "${PECS_ENV_PATH}"
  --vanicore-env-path "${VANICORE_ENV_PATH}"
  --pecs-compose-dir "${PECS_COMPOSE_DIR}"
  --pecs-compose-service-name "${PECS_COMPOSE_SERVICE_NAME}"
)

if [[ -n "${VANICORE_RESTART_COMMAND:-}" ]]; then
  args+=(--vanicore-restart-command "${VANICORE_RESTART_COMMAND}")
fi

if [[ "${EXECUTE_VANICORE_RESTART:-0}" == "1" ]]; then
  args+=(--execute-vanicore-restart)
fi

if [[ "${FORCE_ROTATE_KEY:-0}" == "1" ]]; then
  args+=(--force-rotate-key)
fi

exec python3 "${PY_SCRIPT}" "${args[@]}"

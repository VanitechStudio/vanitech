#!/usr/bin/env bash

set -u
set -o pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="${ROOT_DIR:-$(cd "$SCRIPT_DIR/../.." && pwd)}"

VANICORE_INFRA_DIR="${VANICORE_INFRA_DIR:-$ROOT_DIR/apps/vanicore/infra}"
PECS_INFRA_DIR="${PECS_INFRA_DIR:-$ROOT_DIR/apps/pecs/infra}"

VANICORE_BACKEND_HEALTH_URL="${VANICORE_BACKEND_HEALTH_URL:-http://127.0.0.1:8101/health/live}"
VANICORE_FRONTEND_URL="${VANICORE_FRONTEND_URL:-http://127.0.0.1:3100}"
PECS_BACKEND_HEALTH_URL="${PECS_BACKEND_HEALTH_URL:-http://127.0.0.1:8001/health/live}"
MINIO_HEALTH_URL="${MINIO_HEALTH_URL:-http://127.0.0.1:9002/minio/health/live}"
HTTP_TIMEOUT_SECONDS="${HTTP_TIMEOUT_SECONDS:-8}"

PASS_COUNT=0
WARN_COUNT=0
FAIL_COUNT=0

print_usage() {
  cat <<'USAGE'
Usage: bash ops/health/check_vanitech_health.sh [--help]

Environment overrides:
  ROOT_DIR
  VANICORE_INFRA_DIR
  PECS_INFRA_DIR
  VANICORE_BACKEND_HEALTH_URL
  VANICORE_FRONTEND_URL
  PECS_BACKEND_HEALTH_URL
  MINIO_HEALTH_URL
  HTTP_TIMEOUT_SECONDS

Note:
  This script does not run the full tenant lifecycle harness.
USAGE
}

log_line() {
  local level="$1"
  local message="$2"
  printf '[%s] %s\n' "$level" "$message"
}

pass() {
  PASS_COUNT=$((PASS_COUNT + 1))
  log_line "PASS" "$1"
}

warn() {
  WARN_COUNT=$((WARN_COUNT + 1))
  log_line "WARN" "$1"
}

fail() {
  FAIL_COUNT=$((FAIL_COUNT + 1))
  log_line "FAIL" "$1"
}

info() {
  log_line "INFO" "$1"
}

check_command() {
  local cmd="$1"
  if command -v "$cmd" >/dev/null 2>&1; then
    pass "Command available: $cmd"
  else
    fail "Missing command: $cmd"
  fi
}

get_compose_service_cid() {
  local compose_dir="$1"
  local service_name="$2"
  (
    cd "$compose_dir" >/dev/null 2>&1 || exit 0
    docker compose ps -q "$service_name" 2>/dev/null | head -n1
  )
}

check_compose_service() {
  local compose_dir="$1"
  local service_name="$2"
  local require_health="${3:-0}"
  local cid state health

  cid="$(get_compose_service_cid "$compose_dir" "$service_name")"
  if [ -z "$cid" ]; then
    fail "Compose service not running: $service_name ($compose_dir)"
    return
  fi

  state="$(docker inspect -f '{{.State.Status}}' "$cid" 2>/dev/null || true)"
  health="$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}n/a{{end}}' "$cid" 2>/dev/null || true)"

  if [ "$state" != "running" ]; then
    fail "Service not running: $service_name (state=$state)"
    return
  fi

  if [ "$require_health" = "1" ] && [ "$health" != "healthy" ]; then
    fail "Service health check not healthy: $service_name (health=$health)"
    return
  fi

  if [ "$health" = "n/a" ]; then
    pass "Service running: $service_name (no healthcheck)"
  else
    pass "Service running: $service_name (health=$health)"
  fi
}

check_http_endpoint() {
  local label="$1"
  local url="$2"
  local accept_redirect="${3:-0}"
  local status

  status="$(
    curl -sS -o /dev/null -w '%{http_code}' \
      --connect-timeout 5 \
      --max-time "$HTTP_TIMEOUT_SECONDS" \
      "$url" 2>/dev/null || printf '000'
  )"

  if [ "$accept_redirect" = "1" ]; then
    if [ "$status" -ge 200 ] && [ "$status" -lt 400 ]; then
      pass "$label reachable (status=$status)"
      return
    fi
    fail "$label unreachable (status=$status, url=$url)"
    return
  fi

  if [ "$status" = "200" ]; then
    pass "$label healthy (status=200)"
  else
    fail "$label check failed (status=$status, url=$url)"
  fi
}

print_harness_reminder() {
  cat <<'REMINDER'
[INFO] Lifecycle harness reminder (not executed by this script):
  cd /home/vawriel/vanitech
  PECS_INTERNAL_API_KEY="$(docker exec pecs-backend sh -lc 'printenv VANICORE_INTERNAL_API_KEY')" \
  PRODUCT_CODE="VANIUM" \
  PECS_INTERNAL_PRODUCT_CODE="PECS" \
  VANICORE_ADMIN_EMAIL="<redacted>" \
  VANICORE_ADMIN_PASSWORD="<redacted>" \
  PECS_ADMIN_EMAIL="<redacted>" \
  PECS_ADMIN_PASSWORD="<redacted>" \
  bash apps/vanicore/infra/scripts/test_tenant_lifecycle.sh
REMINDER
}

main() {
  if [ "${1:-}" = "--help" ] || [ "${1:-}" = "-h" ]; then
    print_usage
    exit 0
  fi

  info "Phase 7C health check starting"
  info "Repo root: $ROOT_DIR"

  check_command docker
  check_command curl

  if [ "$FAIL_COUNT" -gt 0 ]; then
    fail "Cannot continue due to missing prerequisites"
    exit 1
  fi

  check_compose_service "$VANICORE_INFRA_DIR" "vanicore-backend" 1
  check_compose_service "$VANICORE_INFRA_DIR" "vanicore-frontend" 0
  check_compose_service "$VANICORE_INFRA_DIR" "vanicore-postgres" 1
  check_compose_service "$PECS_INFRA_DIR" "pecs-backend" 1
  check_compose_service "$PECS_INFRA_DIR" "pecs-minio" 1

  check_http_endpoint "VaniCore backend" "$VANICORE_BACKEND_HEALTH_URL" 0
  check_http_endpoint "VaniCore frontend" "$VANICORE_FRONTEND_URL" 1
  check_http_endpoint "PECS backend" "$PECS_BACKEND_HEALTH_URL" 0
  check_http_endpoint "PECS MinIO" "$MINIO_HEALTH_URL" 0

  if docker network inspect vanitech-net >/dev/null 2>&1; then
    pass "Docker network available: vanitech-net"
  else
    warn "Docker network vanitech-net not found"
  fi

  print_harness_reminder

  info "Health summary: pass=$PASS_COUNT warn=$WARN_COUNT fail=$FAIL_COUNT"
  if [ "$FAIL_COUNT" -gt 0 ]; then
    exit 1
  fi
}

main "$@"

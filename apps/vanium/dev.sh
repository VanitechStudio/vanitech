#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

BACKEND_INFRA_DIR="$REPO_ROOT/apps/pecs/infra"
USER_UI_DIR="$REPO_ROOT/apps/pecs-user/pecs-user-ui"
ADMIN_UI_DIR="$REPO_ROOT/apps/pecs-admin/pecs-admin-ui"

print_menu() {
  cat <<'MENU'
Vanium Dev Helper
1) Start backend stack
2) Start user frontend
3) Start admin frontend
4) Show health URLs
q) Quit
MENU
}

show_health_urls() {
  cat <<'URLS'
Local health and service URLs:
- User UI: http://localhost:3000
- Admin UI: http://localhost:3001
- Backend live: http://127.0.0.1:8001/health/live
- Backend ready: http://127.0.0.1:8001/health/ready
- MinIO live: http://127.0.0.1:9002/minio/health/live
- MinIO console: http://127.0.0.1:9003
URLS
}

start_backend_stack() {
  if ! command -v docker >/dev/null 2>&1; then
    echo "Error: docker is not installed or not in PATH."
    exit 1
  fi

  echo "Starting backend stack from: $BACKEND_INFRA_DIR"
  (
    cd "$BACKEND_INFRA_DIR"
    docker compose up -d
  )
}

start_user_frontend() {
  if ! command -v npm >/dev/null 2>&1; then
    echo "Error: npm is not installed or not in PATH."
    exit 1
  fi

  echo "Starting user frontend from: $USER_UI_DIR"
  echo "Expected URL: http://localhost:3000"
  (
    cd "$USER_UI_DIR"
    npm run dev
  )
}

start_admin_frontend() {
  if ! command -v npm >/dev/null 2>&1; then
    echo "Error: npm is not installed or not in PATH."
    exit 1
  fi

  echo "Starting admin frontend from: $ADMIN_UI_DIR"
  echo "Expected URL: http://localhost:3001"
  (
    cd "$ADMIN_UI_DIR"
    npm run dev -- --port 3001
  )
}

print_menu
read -r -p "Select an option: " choice

case "$choice" in
  1)
    start_backend_stack
    ;;
  2)
    start_user_frontend
    ;;
  3)
    start_admin_frontend
    ;;
  4)
    show_health_urls
    ;;
  q|Q)
    echo "Bye."
    ;;
  *)
    echo "Invalid option: $choice"
    exit 1
    ;;
esac

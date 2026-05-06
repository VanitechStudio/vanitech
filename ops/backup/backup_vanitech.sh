#!/usr/bin/env bash

set -u
set -o pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="${ROOT_DIR:-$(cd "$SCRIPT_DIR/../.." && pwd)}"
BACKUP_ROOT="${BACKUP_ROOT:-$ROOT_DIR/backups}"
TIMESTAMP="${BACKUP_TIMESTAMP:-$(date -u +%Y-%m-%d_%H%M%S)}"
BACKUP_DIR="$BACKUP_ROOT/$TIMESTAMP"

DRY_RUN=0

PASS_COUNT=0
WARN_COUNT=0
FAIL_COUNT=0

print_usage() {
  cat <<'USAGE'
Usage: bash ops/backup/backup_vanitech.sh [--dry-run] [--help]

Environment variables:
  ROOT_DIR         Default: auto-detected repo root
  BACKUP_ROOT      Default: $ROOT_DIR/backups
  BACKUP_TIMESTAMP Default: UTC timestamp YYYY-MM-DD_HHMMSS

Notes:
  - This script does not delete old backups.
  - Secrets are never printed to stdout.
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

run_cmd() {
  if [ "$DRY_RUN" -eq 1 ]; then
    printf '[DRY-RUN] '
    printf '%q ' "$@"
    printf '\n'
    return 0
  fi
  "$@"
}

require_cmd() {
  local cmd="$1"
  if command -v "$cmd" >/dev/null 2>&1; then
    pass "Found required command: $cmd"
    return 0
  fi
  fail "Missing required command: $cmd"
  return 1
}

compose_service_cid() {
  local compose_dir="$1"
  local service_name="$2"
  (
    cd "$compose_dir" >/dev/null 2>&1 || exit 0
    docker compose ps -q "$service_name" 2>/dev/null | head -n1
  )
}

container_name_from_cid() {
  local cid="$1"
  docker inspect --format '{{.Name}}' "$cid" 2>/dev/null | sed 's#^/##'
}

ensure_dir() {
  local dir_path="$1"
  if [ "$DRY_RUN" -eq 1 ]; then
    info "Would create directory: $dir_path"
    return 0
  fi
  mkdir -p "$dir_path"
}

write_file() {
  local file_path="$1"
  local content="$2"
  if [ "$DRY_RUN" -eq 1 ]; then
    info "Would write file: $file_path"
    return 0
  fi
  printf '%s\n' "$content" > "$file_path"
}

copy_preserve_path() {
  local src_rel="$1"
  local src_abs="$ROOT_DIR/$src_rel"
  local dst_abs="$BACKUP_DIR/env_examples/$src_rel"

  if [ ! -f "$src_abs" ]; then
    warn "Skipped missing file: $src_rel"
    return 0
  fi

  ensure_dir "$(dirname "$dst_abs")" || {
    fail "Cannot create destination directory for $src_rel"
    return 1
  }

  if run_cmd cp "$src_abs" "$dst_abs"; then
    pass "Backed up: $src_rel"
    return 0
  fi

  fail "Failed to copy: $src_rel"
  return 1
}

backup_status_snapshots() {
  local vanicore_out="$BACKUP_DIR/meta/vanicore_compose_ps.txt"
  local pecs_out="$BACKUP_DIR/meta/pecs_compose_ps.txt"

  ensure_dir "$BACKUP_DIR/meta" || return 1

  if [ "$DRY_RUN" -eq 1 ]; then
    info "Would capture docker compose status snapshots"
    return 0
  fi

  if (
    cd "$ROOT_DIR/apps/vanicore/infra" &&
      docker compose ps
  ) >"$vanicore_out" 2>/dev/null; then
    pass "Captured VaniCore compose status snapshot"
  else
    warn "Could not capture VaniCore compose status snapshot"
  fi

  if (
    cd "$ROOT_DIR/apps/pecs/infra" &&
      docker compose ps
  ) >"$pecs_out" 2>/dev/null; then
    pass "Captured PECS compose status snapshot"
  else
    warn "Could not capture PECS compose status snapshot"
  fi
}

backup_vanicore_postgres() {
  local compose_dir="$ROOT_DIR/apps/vanicore/infra"
  local cid container_name dump_file db_name db_user

  cid="$(compose_service_cid "$compose_dir" "vanicore-postgres")"
  if [ -z "$cid" ]; then
    fail "VaniCore postgres container is not running; cannot back up database"
    return 1
  fi

  container_name="$(container_name_from_cid "$cid")"
  if [ -z "$container_name" ]; then
    fail "Unable to resolve VaniCore postgres container name"
    return 1
  fi

  dump_file="$BACKUP_DIR/vanicore/vanicore_postgres.sql"
  ensure_dir "$BACKUP_DIR/vanicore" || return 1

  if [ "$DRY_RUN" -eq 1 ]; then
    info "Would run pg_dump inside container: $container_name"
    pass "Planned VaniCore postgres backup: $dump_file"
    return 0
  fi

  if docker exec "$container_name" sh -lc 'PGPASSWORD="${POSTGRES_PASSWORD:-}" pg_dump -U "${POSTGRES_USER:-vanicore}" "${POSTGRES_DB:-vanicore}"' >"$dump_file"; then
    db_name="$(docker exec "$container_name" sh -lc 'printf "%s" "${POSTGRES_DB:-vanicore}"' 2>/dev/null || printf 'vanicore')"
    db_user="$(docker exec "$container_name" sh -lc 'printf "%s" "${POSTGRES_USER:-vanicore}"' 2>/dev/null || printf 'vanicore')"
    write_file "$BACKUP_DIR/vanicore/metadata.txt" "container=$container_name
db_name=$db_name
db_user=$db_user
dump_file=$(basename "$dump_file")"
    pass "VaniCore postgres dump created: $dump_file"
    return 0
  fi

  rm -f "$dump_file"
  fail "Failed to create VaniCore postgres dump"
  return 1
}

backup_pecs_database() {
  local compose_dir="$ROOT_DIR/apps/pecs/infra"
  local cid container_name db_url mode app_data_archive

  cid="$(compose_service_cid "$compose_dir" "pecs-backend")"
  if [ -z "$cid" ]; then
    warn "PECS backend container not running; skipped PECS database backup"
    return 0
  fi

  container_name="$(container_name_from_cid "$cid")"
  if [ -z "$container_name" ]; then
    warn "Unable to resolve PECS backend container name; skipped PECS database backup"
    return 0
  fi

  db_url="$(docker exec "$container_name" sh -lc 'printenv DATABASE_URL || true' 2>/dev/null || true)"
  mode="sqlite-default"
  if [ -n "$db_url" ]; then
    case "$db_url" in
      sqlite*) mode="sqlite" ;;
      postgresql*|postgres*) mode="postgres" ;;
      *) mode="unknown" ;;
    esac
  fi

  ensure_dir "$BACKUP_DIR/pecs" || return 1

  if [ "$mode" = "sqlite" ] || [ "$mode" = "sqlite-default" ]; then
    app_data_archive="$BACKUP_DIR/pecs/pecs_app_data.tar.gz"
    if [ "$DRY_RUN" -eq 1 ]; then
      info "Would archive PECS /app/data from container: $container_name"
      pass "Planned PECS sqlite/app-data backup: $app_data_archive"
      return 0
    fi

    if docker exec "$container_name" sh -lc 'test -d /app/data' &&
      docker exec "$container_name" sh -lc 'tar -czf - -C /app data' >"$app_data_archive"; then
      write_file "$BACKUP_DIR/pecs/metadata.txt" "container=$container_name
db_mode=$mode
archive_file=$(basename "$app_data_archive")"
      pass "PECS sqlite/app-data archive created: $app_data_archive"
      return 0
    fi

    rm -f "$app_data_archive"
    fail "Failed to archive PECS /app/data"
    return 1
  fi

  if [ "$mode" = "postgres" ]; then
    warn "PECS DATABASE_URL indicates PostgreSQL, but this script only auto-backs up PECS sqlite/app-data in current compose layout"
    warn "Manual PECS PostgreSQL backup is required for this environment"
    return 0
  fi

  warn "Unknown PECS database mode; skipped PECS database backup"
  return 0
}

backup_minio_metadata() {
  local compose_dir="$ROOT_DIR/apps/pecs/infra"
  local cid container_name metadata_tar

  cid="$(compose_service_cid "$compose_dir" "pecs-minio")"
  if [ -z "$cid" ]; then
    warn "PECS MinIO container not running; skipped MinIO metadata backup"
    return 0
  fi

  container_name="$(container_name_from_cid "$cid")"
  if [ -z "$container_name" ]; then
    warn "Unable to resolve MinIO container name; skipped MinIO metadata backup"
    return 0
  fi

  ensure_dir "$BACKUP_DIR/minio" || return 1

  if [ "$DRY_RUN" -eq 1 ]; then
    info "Would capture MinIO mounts, data listing, and .minio.sys metadata"
    pass "Planned MinIO metadata backup"
    return 0
  fi

  if docker inspect "$container_name" --format '{{json .Mounts}}' >"$BACKUP_DIR/minio/minio_mounts.json"; then
    pass "Captured MinIO mount metadata"
  else
    warn "Failed to capture MinIO mount metadata"
  fi

  if docker exec "$container_name" sh -lc 'ls -la /data' >"$BACKUP_DIR/minio/minio_data_listing.txt"; then
    pass "Captured MinIO /data listing"
  else
    warn "Failed to capture MinIO /data listing"
  fi

  if docker exec "$container_name" sh -lc 'cd /data && ls -1 | sed "/^\\.minio\\.sys$/d"' >"$BACKUP_DIR/minio/minio_bucket_dirs.txt"; then
    pass "Captured MinIO bucket directory listing"
  else
    warn "Failed to capture MinIO bucket directory listing"
  fi

  metadata_tar="$BACKUP_DIR/minio/minio_sys_metadata.tar.gz"
  if docker exec "$container_name" sh -lc 'test -d /data/.minio.sys'; then
    if docker exec "$container_name" sh -lc 'cd /data && tar -czf - .minio.sys' >"$metadata_tar"; then
      pass "Backed up MinIO metadata directory (.minio.sys)"
    else
      rm -f "$metadata_tar"
      warn "Failed to archive MinIO .minio.sys metadata"
    fi
  else
    warn "MinIO .minio.sys directory not found; metadata archive skipped"
  fi
}

write_manifest() {
  local manifest_path="$BACKUP_DIR/manifest.txt"
  local manifest_content

  manifest_content="backup_timestamp_utc=$TIMESTAMP
backup_root=$BACKUP_ROOT
backup_dir=$BACKUP_DIR
dry_run=$DRY_RUN
pass_count=$PASS_COUNT
warn_count=$WARN_COUNT
fail_count=$FAIL_COUNT"

  write_file "$manifest_path" "$manifest_content"
}

main() {
  while [ $# -gt 0 ]; do
    case "$1" in
      --dry-run) DRY_RUN=1 ;;
      -h|--help)
        print_usage
        exit 0
        ;;
      *)
        fail "Unknown argument: $1"
        print_usage
        exit 1
        ;;
    esac
    shift
  done

  info "Phase 7C backup starting"
  info "Repo root: $ROOT_DIR"
  info "Backup destination: $BACKUP_DIR"
  [ "$DRY_RUN" -eq 1 ] && info "Dry-run mode enabled (no files written)"

  require_cmd docker || true
  require_cmd tar || true
  require_cmd date || true

  if [ "$FAIL_COUNT" -gt 0 ]; then
    fail "Prerequisite checks failed; aborting backup run"
    exit 1
  fi

  ensure_dir "$BACKUP_ROOT" || {
    fail "Cannot create backup root: $BACKUP_ROOT"
    exit 1
  }
  ensure_dir "$BACKUP_DIR" || {
    fail "Cannot create backup directory: $BACKUP_DIR"
    exit 1
  }
  ensure_dir "$BACKUP_DIR/env_examples" || true

  copy_preserve_path "apps/vanicore/backend/.env.example"
  copy_preserve_path "apps/vanicore/frontend/.env.example"
  copy_preserve_path "apps/vanicore/infra/.env.example"
  copy_preserve_path "apps/pecs/backend/.env.example"
  copy_preserve_path "apps/vanicore/infra/docker-compose.yml"
  copy_preserve_path "apps/pecs/infra/docker-compose.yml"

  backup_status_snapshots
  backup_vanicore_postgres
  backup_pecs_database
  backup_minio_metadata
  write_manifest

  info "Backup summary: pass=$PASS_COUNT warn=$WARN_COUNT fail=$FAIL_COUNT"
  info "Backup directory: $BACKUP_DIR"

  if [ "$FAIL_COUNT" -gt 0 ]; then
    exit 1
  fi
}

main "$@"

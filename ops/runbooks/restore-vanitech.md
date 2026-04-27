# Restore Vanitech (Phase 7C)

## Goal
Safely restore Vanitech operational state from a backup created by:
- `ops/backup/backup_vanitech.sh`

Default backup location:
- `/home/vawriel/vanitech/backups/YYYY-MM-DD_HHMMSS/`

## Critical Safety Warning
Never run destructive restore commands without manual confirmation.

Before replacing any database or storage data:
1. Confirm the exact backup timestamp folder.
2. Confirm current services are stopped.
3. Confirm you understand data loss impact.
4. Confirm a fresh pre-restore backup exists.

Recommended confirmation phrase for terminal history:
```bash
echo "CONFIRM_RESTORE: I understand this will overwrite existing data"
```

## Prerequisites
1. `docker` and Docker Compose are available.
2. Backup folder exists and includes `manifest.txt`.
3. You know whether PECS is using sqlite (`/app/data`) or an external DB.

## 1) Stop Services Safely
From repo root:
```bash
cd /home/vawriel/vanitech

cd apps/vanicore/infra
docker compose down

cd /home/vawriel/vanitech/apps/pecs/infra
docker compose down
```

Do not use `down -v` unless you intentionally want to delete volumes.

## 2) Restore VaniCore PostgreSQL
Example backup file:
- `/home/vawriel/vanitech/backups/<timestamp>/vanicore/vanicore_postgres.sql`

Bring up only VaniCore postgres first:
```bash
cd /home/vawriel/vanitech/apps/vanicore/infra
docker compose up -d vanicore-postgres
```

Restore SQL dump:
```bash
BACKUP_SQL="/home/vawriel/vanitech/backups/<timestamp>/vanicore/vanicore_postgres.sql"
PG_CID="$(docker compose ps -q vanicore-postgres)"

cat "$BACKUP_SQL" | docker exec -i "$PG_CID" sh -lc 'psql -U "${POSTGRES_USER:-vanicore}" -d "${POSTGRES_DB:-vanicore}"'
```

Then start the full VaniCore stack:
```bash
docker compose up -d
```

## 3) Restore PECS Database
### A) Current default layout (sqlite in `/app/data`)
Example backup artifact:
- `/home/vawriel/vanitech/backups/<timestamp>/pecs/pecs_app_data.tar.gz`

Start PECS backend container:
```bash
cd /home/vawriel/vanitech/apps/pecs/infra
docker compose up -d pecs-backend
```

Restore `/app/data` archive:
```bash
PECS_CID="$(docker compose ps -q pecs-backend)"
BACKUP_TAR="/home/vawriel/vanitech/backups/<timestamp>/pecs/pecs_app_data.tar.gz"

cat "$BACKUP_TAR" | docker exec -i "$PECS_CID" sh -lc 'tar -xzf - -C /app'
```

### B) If PECS uses external PostgreSQL/MySQL
Use your DB-native restore process. This runbook does not perform destructive restore for external PECS DB automatically.

## 4) Restore / Check MinIO Metadata
Available backup artifacts may include:
- `minio/minio_mounts.json`
- `minio/minio_data_listing.txt`
- `minio/minio_bucket_dirs.txt`
- `minio/minio_sys_metadata.tar.gz` (if `.minio.sys` existed)

Bring up MinIO:
```bash
cd /home/vawriel/vanitech/apps/pecs/infra
docker compose up -d pecs-minio
```

If you need to restore `.minio.sys` metadata (advanced/manual):
```bash
MINIO_CID="$(docker compose ps -q pecs-minio)"
META_TAR="/home/vawriel/vanitech/backups/<timestamp>/minio/minio_sys_metadata.tar.gz"

cat "$META_TAR" | docker exec -i "$MINIO_CID" sh -lc 'tar -xzf - -C /data'
```

Only do this when you explicitly intend to overwrite existing MinIO metadata.

## 5) Start Full Services
```bash
cd /home/vawriel/vanitech/apps/pecs/infra
docker compose up -d

cd /home/vawriel/vanitech/apps/vanicore/infra
docker compose up -d
```

## 6) Post-Restore Verification
Run health checks:
```bash
cd /home/vawriel/vanitech
bash ops/health/check_vanitech_health.sh
```

Then run lifecycle harness:
```bash
PECS_INTERNAL_API_KEY="$(docker exec pecs-backend sh -lc 'printenv VANICORE_INTERNAL_API_KEY')" \
PRODUCT_CODE="VANIUM" \
PECS_INTERNAL_PRODUCT_CODE="PECS" \
VANICORE_ADMIN_EMAIL="<redacted>" \
VANICORE_ADMIN_PASSWORD="<redacted>" \
PECS_ADMIN_EMAIL="<redacted>" \
PECS_ADMIN_PASSWORD="<redacted>" \
bash apps/vanicore/infra/scripts/test_tenant_lifecycle.sh
```

Expected:
- `critical_fail=0`

## 7) If Restore Fails
1. Stop both stacks.
2. Collect logs:
   - `docker compose logs --tail=200` from each infra directory.
3. Preserve failing backup folder and current state.
4. Escalate with:
   - backup timestamp
   - failing command
   - exact error output

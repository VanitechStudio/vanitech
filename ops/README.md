# Vanitech Ops

Operational notes, runbooks, backups, and scripts for PECS server hardening and recovery.

## VaniCore -> PECS Hybrid Bootstrap

Use [`bootstrap_vanicore_pecs.py`](/home/vawriel/vanitech/ops/bootstrap_vanicore_pecs.py) to safely synchronize one shared internal API key between:
- `apps/pecs/backend/.env`
- `apps/vanicore/backend/.env`

### Usage (Python)

```bash
python3 /home/vawriel/vanitech/ops/bootstrap_vanicore_pecs.py \
  --vanicore-api-url "http://localhost:8101" \
  --vanicore-admin-email "admin@vanitech.pro" \
  --vanicore-admin-password "change-me" \
  --pecs-base-url "http://localhost:8100" \
  --pecs-compose-service-name "pecs-backend"
```

### Usage (Shell Wrapper)

```bash
export VANICORE_API_URL="http://localhost:8101"
export VANICORE_ADMIN_EMAIL="admin@vanitech.pro"
export VANICORE_ADMIN_PASSWORD="change-me"
export PECS_BASE_URL="http://localhost:8100"
export PECS_COMPOSE_SERVICE_NAME="pecs-backend"

/home/vawriel/vanitech/ops/bootstrap_vanicore_pecs.sh
```

Optional:
- `PECS_ENV_PATH` (default `/home/vawriel/vanitech/apps/pecs/backend/.env`)
- `VANICORE_ENV_PATH` (default `/home/vawriel/vanitech/apps/vanicore/backend/.env`)
- `PECS_COMPOSE_DIR` (default `/home/vawriel/vanitech/apps/pecs/infra`)
- `VANICORE_RESTART_COMMAND`
- `EXECUTE_VANICORE_RESTART=1` to execute the restart command
- `FORCE_ROTATE_KEY=1` to always generate a new key

### Safety Notes

- The script does not blindly overwrite env files; it performs key-level upserts only.
- It creates timestamped backups of every `.env` file before any edit.
- It masks API keys in logs.
- It requires `PECS_COMPOSE_SERVICE_NAME` explicitly and validates it before restart.
- It checks PECS internal health (`/api/v1/internal/health`) after syncing.

## Phase 7C Ops Tooling

New operational scripts:
- Backup: [`ops/backup/backup_vanitech.sh`](/home/vawriel/vanitech/ops/backup/backup_vanitech.sh)
- Health: [`ops/health/check_vanitech_health.sh`](/home/vawriel/vanitech/ops/health/check_vanitech_health.sh)

Key runbooks:
- Restore guide: [`ops/runbooks/restore-vanitech.md`](/home/vawriel/vanitech/ops/runbooks/restore-vanitech.md)
- Incident response: [`ops/runbooks/incident-response.md`](/home/vawriel/vanitech/ops/runbooks/incident-response.md)
- Freeze checklist: [`ops/runbooks/vanicore-freeze-checklist.md`](/home/vawriel/vanitech/ops/runbooks/vanicore-freeze-checklist.md)
- VaniCore public access prep: [`ops/runbooks/vanicore-public-access.md`](/home/vawriel/vanitech/ops/runbooks/vanicore-public-access.md)

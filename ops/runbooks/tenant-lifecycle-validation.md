# Tenant Lifecycle Validation (Phase 6F)

## Goal
Validate end-to-end manual billing lifecycle behavior across VaniCore, PECS backend, and Vanium UI:

1. Tenant auto-provisions on create.
2. Suspend blocks writes but keeps read/list/preview paths available.
3. Reactivate restores write access.
4. Low quota blocks uploads.
5. Quota restore allows uploads again.
6. Lifecycle audit events are recorded in VaniCore.

## Scope
Applies to:
- `apps/vanicore/backend`
- `apps/pecs/backend`
- `apps/pecs-user/pecs-user-ui`
- `apps/vanicore/infra/scripts/test_tenant_lifecycle.sh`

This runbook does not require backend contract changes and does not remove endpoints.

## Prerequisites
1. Services are running and reachable.
2. Required CLI tools:
   - `bash`
   - `curl`
   - `jq`
3. Credentials:
   - VaniCore admin: `VANICORE_ADMIN_EMAIL`, `VANICORE_ADMIN_PASSWORD`
   - PECS admin: `PECS_ADMIN_EMAIL`, `PECS_ADMIN_PASSWORD`
4. Product setup in VaniCore:
   - Vanium/PECS product exists and connector is configured.

## Script Harness
Primary script:
- `apps/vanicore/infra/scripts/test_tenant_lifecycle.sh`

### Environment Variables
- `VANICORE_BASE_URL` (default: `http://127.0.0.1:8101/api/v1`)
- `PECS_BASE_URL` (default: `http://127.0.0.1:8001/api/v1`)
- `VANICORE_ADMIN_EMAIL`
- `VANICORE_ADMIN_PASSWORD`
- `PECS_ADMIN_EMAIL` (defaults to VaniCore admin email)
- `PECS_ADMIN_PASSWORD` (defaults to VaniCore admin password)
- `PECS_INTERNAL_API_KEY` (required for secure tenant workspace resolution via internal API)
- `PECS_INTERNAL_PRODUCT_CODE` (default: `PRODUCT_CODE`, must match PECS `VANICORE_PRODUCT_CODE`)
- `PRODUCT_CODE` (default: `VANIUM`)
- `VANICORE_PRODUCT_ID` (optional explicit override)
- `TENANT_PLAN` (default: `trial`)
- `INITIAL_QUOTA_BYTES` (default: `10485760`)
- `RUN_ID` (optional; script auto-generates)

Important:
- The resolved VaniCore product must use `connector_type=pecs`.
- If the resolved product connector is `internal` or `dummy`, the harness exits with a critical failure because canonical tenant mapping cannot be guaranteed.

### Run (Local)
```bash
cd /home/vawriel/vanitech

VANICORE_ADMIN_EMAIL="admin@vanitech.pro" \
VANICORE_ADMIN_PASSWORD="<redacted>" \
PECS_ADMIN_EMAIL="admin@vanitech.pro" \
PECS_ADMIN_PASSWORD="<redacted>" \
PECS_INTERNAL_API_KEY="<redacted-internal-key>" \
PECS_INTERNAL_PRODUCT_CODE="VANIUM" \
bash apps/vanicore/infra/scripts/test_tenant_lifecycle.sh
```

### Run (Public/Hybrid)
```bash
cd /home/vawriel/vanitech

VANICORE_BASE_URL="https://vanicore-api.example.com/api/v1" \
PECS_BASE_URL="https://api.vanitech.pro/api/v1" \
VANICORE_ADMIN_EMAIL="admin@vanitech.pro" \
VANICORE_ADMIN_PASSWORD="<redacted>" \
PECS_ADMIN_EMAIL="admin@vanitech.pro" \
PECS_ADMIN_PASSWORD="<redacted>" \
PECS_INTERNAL_API_KEY="<redacted-internal-key>" \
PECS_INTERNAL_PRODUCT_CODE="VANIUM" \
bash apps/vanicore/infra/scripts/test_tenant_lifecycle.sh
```

## What The Script Verifies
1. Create tenant from VaniCore (`POST /tenants`) and wait for auto-provision success.
2. Resolve tenant workspace in PECS via internal tenant usage mapping (not `/workspaces/me`).
3. Validate mapping payload for the exact VaniCore tenant id and required fields (`workspace_id`, `tenant_status`, `tenant_plan`).
4. Validate baseline read/write behavior.
5. Suspend tenant (`PATCH /tenants/{id}/status`, status=`suspended`).
6. Confirm PECS write endpoints return `403` with read-only messaging.
7. Confirm PECS read endpoints (entities/activity/usage) still return `200`.
8. Reactivate tenant (`PATCH /tenants/{id}/status`, status=`active`).
9. Confirm writes work again.
10. Lower quota (`PATCH /tenants/{id}/plan`) and confirm upload is blocked with `403` + quota message.
11. Restore quota and confirm upload works again.
12. Verify VaniCore audit entries for lifecycle update events.

## PASS / FAIL / SKIP Semantics
- `PASS`: check completed with expected behavior.
- `FAIL`: behavior deviates.
- `SKIP`: test condition not safely available (for example too-low usage to validate forced quota exceed).
- Script exits non-zero only when one or more **critical** checks fail.

## Expected Success Criteria
1. Auto-provision reaches `provision_status=active`.
2. PECS internal usage lookup for that exact tenant id returns `200` with `workspace_id`, `tenant_status`, and `tenant_plan`.
3. Suspended tenant blocks write operations with `403`.
4. Suspended tenant still permits read/list/activity access.
5. Reactivated tenant permits write operations again.
6. Quota-exceeded upload returns `403` with quota denial messaging.
7. Audit log contains lifecycle events:
   - `tenant_status_update_started`
   - `tenant_status_update_success`
   - `tenant_plan_update_started`
   - `tenant_plan_update_success`

## Manual API Spot Checks
### 1) Suspend tenant
```bash
curl -X PATCH "$VANICORE_BASE_URL/tenants/<tenant_id>/status" \
  -H "Authorization: Bearer <vanicore_token>" \
  -H "Content-Type: application/json" \
  -d '{"status":"suspended","reason":"manual_billing"}'
```

### 2) Verify write blocked (PECS)
```bash
curl -X POST "$PECS_BASE_URL/entities?name=blocked-test&type=folder&workspace_id=<workspace_id>" \
  -H "Authorization: Bearer <pecs_token>"
```
Expected: `403` and read-only message.

### 3) Reactivate
```bash
curl -X PATCH "$VANICORE_BASE_URL/tenants/<tenant_id>/status" \
  -H "Authorization: Bearer <vanicore_token>" \
  -H "Content-Type: application/json" \
  -d '{"status":"active"}'
```

### 4) Set low quota
```bash
curl -X PATCH "$VANICORE_BASE_URL/tenants/<tenant_id>/plan" \
  -H "Authorization: Bearer <vanicore_token>" \
  -H "Content-Type: application/json" \
  -d '{"plan":"trial","quota_bytes":1024}'
```

## Manual UI Validation (Vanium)
After tenant status/quota changes from VaniCore:
1. Open Vanium user UI and switch to affected workspace.
2. Confirm plan badge and quota data are visible.
3. Confirm suspended workspace shows read-only banner.
4. Confirm upload/write actions are disabled when suspended.
5. Confirm uploads are blocked when quota is exceeded.
6. Confirm read/preview/list views remain accessible while suspended.

## Safety Notes
1. The script creates a unique timestamped tenant and files; it does not run destructive global cleanup.
2. Script does not print tokens or passwords.
3. If you want to remove generated tenants later, delete only known test tenants explicitly from VaniCore.

## Known Limitations
1. `expired` lifecycle status is not currently part of VaniCore tenant status enum; active/suspended are validated directly.
2. Quota-exceed test requires non-trivial usage; if usage remains too low, quota-force step can be skipped safely.
3. The harness validates key write endpoints and read endpoints; it is not a full load/performance test.

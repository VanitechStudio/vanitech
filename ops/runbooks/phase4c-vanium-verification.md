# Phase 4C Vanium/PECS Verification

## Purpose
This runbook validates Phase 4B behavior in a safe, repeatable way before Phase 5 frontend redesign.

Primary harness:
- `apps/pecs/infra/scripts/test_phase4c.sh`

The script focuses on:
- health
- auth login
- storage usage
- root entity listing
- upload flow
- storage usage delta after upload
- entity visibility
- optional rename/delete/trash/restore/activity checks (when endpoints are available)
- optional ACL/security negative checks with a second user

## Prerequisites
1. Backend is reachable:
   - Local: `http://127.0.0.1:8001/api/v1`
   - Public: `https://api.vanitech.pro/api/v1`
2. Required tools on the runner host:
   - `bash`
   - `curl`
   - `jq`
3. Credentials:
   - `ADMIN_EMAIL`
   - `ADMIN_PASSWORD`
4. Optional for ACL checks:
   - `TEST_USER_EMAIL`
   - `TEST_USER_PASSWORD`
5. Suggested local services:
   - Docker compose stack under `apps/pecs/infra`
   - `pecs-backend`
   - `pecs-minio`

## Environment Variables
- `BASE_URL` (default: `http://127.0.0.1:8001/api/v1`)
- `PUBLIC_BASE_URL` (default: `https://api.vanitech.pro/api/v1`)
- `ADMIN_EMAIL`
- `ADMIN_PASSWORD`
- `TEST_USER_EMAIL` (optional)
- `TEST_USER_PASSWORD` (optional)
- `CLEANUP_TEST_ARTIFACTS` (optional, default `true`)
- `RUN_ID` (optional; auto-generated when omitted)

## Run Against Local Backend
```bash
cd /home/vawriel/vanitech

ADMIN_EMAIL="admin@example.com" \
ADMIN_PASSWORD="replace-me" \
TEST_USER_EMAIL="user2@example.com" \
TEST_USER_PASSWORD="replace-me" \
bash apps/pecs/infra/scripts/test_phase4c.sh
```

## Run Against Public API
```bash
cd /home/vawriel/vanitech

PUBLIC_BASE_URL="https://api.vanitech.pro/api/v1" \
BASE_URL="https://api.vanitech.pro/api/v1" \
ADMIN_EMAIL="admin@example.com" \
ADMIN_PASSWORD="replace-me" \
TEST_USER_EMAIL="user2@example.com" \
TEST_USER_PASSWORD="replace-me" \
bash apps/pecs/infra/scripts/test_phase4c.sh
```

## Output and Exit Behavior
The script prints one line per check using:
- `PASS`
- `FAIL`
- `SKIP`

Each line includes:
- endpoint
- HTTP status
- short response summary

Exit code behavior:
- non-zero only when one or more **critical** checks fail
- zero when only non-critical checks fail or checks are skipped

## Expected Pass Criteria
1. Critical checks are all `PASS`:
   - `health/live`
   - admin login
   - baseline storage usage retrieval
   - root entity listing
   - upload
   - storage usage increases after upload
   - uploaded entity is listed
2. Optional checks are either:
   - `PASS`, or
   - `SKIP` with explicit reason (endpoint unavailable, missing setup, or missing second user credentials)
3. ACL negative checks do not allow a second non-admin user to access/mutate another user’s entity.

## Known Limitations
1. Optional endpoint checks rely on `openapi.json` when available. If OpenAPI is unavailable, the script falls back to best-effort calls and may report endpoint-missing routes as `SKIP`.
2. ACL checks are skipped when second-user credentials are missing, invalid, same account as admin, or admin-privileged.
3. Storage usage validation uses retry polling to tolerate short consistency/cache windows.
4. Cleanup is best-effort and limited to the script’s own timestamped `phase4c-*` artifact.

## Safety Notes
1. The harness creates unique timestamped file names per run.
2. The harness does not run production-wide cleanup.
3. Only the created test artifact is targeted for cleanup (best-effort).

## Manual UI Checks (https://pecs.vanitech.pro)
- a. Login:
  - Sign in with a testable account.
  - Confirm dashboard loads without auth loop.
- b. Dashboard storage card updates:
  - Capture storage value.
  - Upload a file and confirm card updates after refresh/state settle.
- c. Upload file:
  - Upload a small text file from the storage view.
  - Confirm the file appears in listing.
- d. Activity feed shows upload/rename/delete:
  - Upload a file, rename it, move it to trash.
  - Confirm corresponding activity entries appear.
- e. Trash flow:
  - Open trash, confirm entity appears.
  - Restore entity and confirm it returns to active listing.
- f. Shared/team room basic check:
  - Open a shared/team room.
  - Verify basic access behavior (view and permitted actions) still works.

# VaniCore Development Freeze Checklist (Phase 7C)

Use this checklist before freezing VaniCore work and returning focus to Vanium/PECS beta polish.

## Release Gate Checklist
- [ ] Lifecycle harness passes with `critical_fail=0`.
- [ ] Backup script tested (`ops/backup/backup_vanitech.sh --dry-run`, then real run when approved).
- [ ] Health script tested (`ops/health/check_vanitech_health.sh`) with no critical failures.
- [ ] Product `VANIUM` is registered and uses `connector_type=pecs`.
- [ ] `PECS_INTERNAL_BASE_URL` is set to Docker DNS target (`http://pecs-backend:8000`) in runtime config.
- [ ] No database ports are publicly exposed on `0.0.0.0` (loopback/internal only).
- [ ] Secrets are not committed to git.
- [ ] Git status is clean for intended freeze commit.
- [ ] Commit checkpoint/tag created for freeze baseline.

## Quick Verification Commands
```bash
cd /home/vawriel/vanitech

# 1) Health
bash ops/health/check_vanitech_health.sh

# 2) Lifecycle harness (manual credentials required)
PECS_INTERNAL_API_KEY="$(docker exec pecs-backend sh -lc 'printenv VANICORE_INTERNAL_API_KEY')" \
PRODUCT_CODE="VANIUM" \
PECS_INTERNAL_PRODUCT_CODE="PECS" \
VANICORE_ADMIN_EMAIL="<redacted>" \
VANICORE_ADMIN_PASSWORD="<redacted>" \
PECS_ADMIN_EMAIL="<redacted>" \
PECS_ADMIN_PASSWORD="<redacted>" \
bash apps/vanicore/infra/scripts/test_tenant_lifecycle.sh

# 3) Port exposure quick check
ss -ltn | grep -E ':5432|:5434|:8001|:8101|:3100|:9002|:9003' || true

# 4) Git hygiene
git status --short
git -C apps/pecs status --short
```

## Freeze Commit Guidance
1. Commit only operational hardening/runbook files intended for freeze.
2. Record freeze commit hash in release notes.
3. Optionally create a lightweight tag (example: `vanicore-freeze-2026-04-27`).

## Post-Freeze Rule
After freeze, VaniCore changes should be limited to:
- security fixes
- incident recovery fixes
- connector-critical hotfixes

No feature expansions without explicit unfreeze approval.

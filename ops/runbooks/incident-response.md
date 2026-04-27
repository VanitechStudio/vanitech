# Vanitech Incident Response Runbook (Phase 7C)

## Scope
Applies to:
- VaniCore (`apps/vanicore/infra`)
- PECS/Vanium backend (`apps/pecs/infra`)
- MinIO
- Connectivity between VaniCore and PECS internal endpoints

## First 5-Minute Triage
1. Capture current service health:
```bash
cd /home/vawriel/vanitech
bash ops/health/check_vanitech_health.sh
```
2. Capture compose status:
```bash
cd apps/vanicore/infra && docker compose ps
cd /home/vawriel/vanitech/apps/pecs/infra && docker compose ps
```
3. Capture recent logs:
```bash
cd /home/vawriel/vanitech/apps/vanicore/infra && docker compose logs --tail=150
cd /home/vawriel/vanitech/apps/pecs/infra && docker compose logs --tail=150
```

## Incident: VaniCore Cannot Login
Symptoms:
- Login fails in VaniCore UI/API
- `POST /api/v1/auth/login` returns `401` or network error

Inspect:
```bash
curl -sS -o /tmp/vanicore_login_status.json -w "%{http_code}\n" \
  -X POST http://127.0.0.1:8101/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"<admin-email>","password":"<redacted>"}'

cd /home/vawriel/vanitech/apps/vanicore/infra
docker compose logs --tail=200 vanicore-backend
```

Safe recovery:
1. Confirm backend is healthy: `http://127.0.0.1:8101/health/live`.
2. Confirm DB container is healthy.
3. If needed, restart only backend:
```bash
cd /home/vawriel/vanitech/apps/vanicore/infra
docker compose restart vanicore-backend
```

Escalation notes:
- If DB schema/auth errors appear repeatedly, escalate with backend log excerpt and timestamp.

## Incident: PECS Backend Down
Symptoms:
- `http://127.0.0.1:8001/health/live` fails
- Upload/list APIs fail

Inspect:
```bash
cd /home/vawriel/vanitech/apps/pecs/infra
docker compose ps
docker compose logs --tail=200 pecs-backend
```

Safe recovery:
1. Restart backend only:
```bash
docker compose restart pecs-backend
```
2. If MinIO dependency is unhealthy, recover MinIO first.

Escalation notes:
- Include health output and last 200 backend log lines.

## Incident: Tenant Provisioning Failed
Symptoms:
- VaniCore tenant `provision_status=failed`
- Harness fails on provisioning checks

Inspect:
```bash
cd /home/vawriel/vanitech/apps/vanicore/infra
docker compose logs --tail=250 vanicore-backend

cd /home/vawriel/vanitech/apps/pecs/infra
docker compose logs --tail=250 pecs-backend
```

Safe recovery:
1. Confirm PECS internal endpoint reachable from VaniCore container:
```bash
docker exec vanicore-vanicore-backend-1 sh -lc 'curl -sS -f http://pecs-backend:8000/health/live'
```
2. Retry provisioning from VaniCore Orchestration page (fallback path).
3. Re-run lifecycle harness after fix.

Escalation notes:
- Provide tenant id, product id, connector type, and failing response body.

## Incident: Internal API Key Mismatch
Symptoms:
- PECS internal endpoints return `401/403`
- Provisioning/audit sync fails

Inspect:
```bash
docker exec vanicore-vanicore-backend-1 sh -lc 'printenv PECS_CONNECTOR_API_KEY | wc -c'
docker exec pecs-backend sh -lc 'printenv VANICORE_INTERNAL_API_KEY | wc -c'
```

Safe recovery:
1. Set matching key values in runtime env/config.
2. Restart affected services:
```bash
cd /home/vawriel/vanitech/apps/vanicore/infra && docker compose restart vanicore-backend
cd /home/vawriel/vanitech/apps/pecs/infra && docker compose restart pecs-backend
```

Escalation notes:
- Never paste raw keys into tickets/chat; share only key length/fingerprint.

## Incident: Product Connector Wrong
Symptoms:
- Product `VANIUM` uses wrong `connector_type`
- Provisioning routes to dummy/internal unexpectedly

Inspect:
```bash
curl -sS http://127.0.0.1:8101/api/v1/products \
  -H "Authorization: Bearer <vanicore_token>"
```

Safe recovery:
1. Ensure Vanium product connector is `pecs`.
2. Ensure connector base URL remains valid for fallback use.
3. Confirm `PECS_INTERNAL_BASE_URL=http://pecs-backend:8000` in VaniCore backend env.

Escalation notes:
- Include product code and current connector_type value.

## Incident: Docker Network Unreachable
Symptoms:
- Cross-service DNS (`pecs-backend`) fails inside VaniCore container
- Internal calls time out

Inspect:
```bash
docker network inspect vanitech-net
docker exec vanicore-vanicore-backend-1 sh -lc 'getent hosts pecs-backend || nslookup pecs-backend || true'
docker exec vanicore-vanicore-backend-1 sh -lc 'curl -sS -f http://pecs-backend:8000/health/live'
```

Safe recovery:
1. Recreate stacks in order (no volume deletion):
```bash
cd /home/vawriel/vanitech/apps/pecs/infra && docker compose down && docker compose up -d
cd /home/vawriel/vanitech/apps/vanicore/infra && docker compose down && docker compose up -d
```

Escalation notes:
- Include `docker network inspect vanitech-net` output excerpt.

## Incident: Cloudflare Tunnel Down
Symptoms:
- Public URL unavailable while local services are healthy

Inspect:
```bash
systemctl status cloudflared --no-pager -n 100
journalctl -u cloudflared -n 150 --no-pager
curl -sS http://127.0.0.1:3100 >/dev/null && echo "local frontend ok"
```

Safe recovery:
1. Restart cloudflared service.
2. Validate tunnel config target points to `127.0.0.1:3100`.
3. Re-check DNS/tunnel status in Cloudflare dashboard.

Escalation notes:
- Include tunnel service logs and affected hostnames.

## Incident: DB Container Unhealthy
Symptoms:
- `vanicore-postgres` health is `unhealthy`
- backend startup/readiness failures

Inspect:
```bash
cd /home/vawriel/vanitech/apps/vanicore/infra
docker compose ps
docker compose logs --tail=250 vanicore-postgres
```

Safe recovery:
1. Restart DB container:
```bash
docker compose restart vanicore-postgres
```
2. Wait for healthy status, then restart backend if needed.

Escalation notes:
- If corruption/storage errors appear, pause and execute backup + restore plan.

## Incident: Disk Nearly Full
Symptoms:
- Docker writes fail
- DB/MinIO errors on write

Inspect:
```bash
df -h
docker system df
```

Safe recovery:
1. Remove only known-safe temporary artifacts/logs.
2. Do not delete named volumes blindly.
3. Create a fresh backup before any cleanup that could impact stateful data.

Escalation notes:
- Include filesystem usage and top directories (`du -sh`) in escalation.

## Escalation Package Template
Provide:
1. Incident start time (UTC)
2. Affected services and endpoint(s)
3. `docker compose ps` output
4. Relevant log excerpt
5. Actions attempted
6. Current status and blocker

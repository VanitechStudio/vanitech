# VaniCore Dockerization (Compose Now, Swarm-Ready Next)

## Goal
Run VaniCore control plane with Docker Compose in a clean isolated setup now, while keeping files ready for Docker Swarm rollout later.

Scope is intentionally limited to:
- `apps/vanicore/backend`
- `apps/vanicore/frontend`
- `apps/vanicore/infra`

## File Structure
Relevant files:
- `apps/vanicore/backend/Dockerfile`
- `apps/vanicore/backend/.dockerignore`
- `apps/vanicore/frontend/Dockerfile`
- `apps/vanicore/frontend/.dockerignore`
- `apps/vanicore/infra/docker-compose.yml`
- `apps/vanicore/infra/.env.example`
- `apps/vanicore/infra/docker-stack.yml`

## Prerequisites
- Docker Engine + Docker Compose plugin installed.
- Backend env file exists: `apps/vanicore/backend/.env`.
- Optional frontend env file: `apps/vanicore/frontend/.env`.

## Compose Run (Current)
From repo root:

```bash
cd apps/vanicore/infra
docker compose config
docker compose build
docker compose up -d
```

Services and ports:
- Frontend: `http://127.0.0.1:3100`
- Backend API (host-only dev/harness exposure): `http://127.0.0.1:8101`
- Postgres: internal only on Docker network (`vanitech-net`), no host port mapping by default

Shared networking:
- VaniCore and PECS Compose stacks are attached to `vanitech-net`.
- Inter-service routing should use Docker DNS names (for example `http://pecs-backend:8000`) instead of host IPs.

## Health Checks and Smoke Tests
Backend health:

```bash
curl -sS http://127.0.0.1:8101/health/live
curl -sS http://127.0.0.1:8101/health/ready
```

Frontend:
- Open `http://127.0.0.1:3100` in browser.

Logs:

```bash
cd apps/vanicore/infra
docker compose logs -f vanicore-postgres
docker compose logs -f vanicore-backend
docker compose logs -f vanicore-frontend
```

## Safe Stop
Stop containers without removing volumes:

```bash
cd apps/vanicore/infra
docker compose down
```

## Safety Warning (Data)
Do **not** remove data volumes unless you intentionally want a full reset.

Avoid this unless explicitly resetting:

```bash
docker compose down -v
```

## Public Subdomain Preparation (Cloudflare)
Future public admin URL:
- `https://vanicore.vanitech.pro`

Recommended initial Cloudflare Tunnel target:
- `http://127.0.0.1:3100` (VaniCore frontend)

Notes:
- Backend can stay internal (`http://127.0.0.1:8101`) for now.
- Expose backend publicly later only if needed (via separate tunnel route or gateway).
- Do not place Cloudflare API tokens/credentials in compose files.

DNS/Tunnel intent:
- Hostname: `vanicore.vanitech.pro`
- Service target: local frontend `127.0.0.1:3100`

Firewall reminder:
- If accessing directly over LAN (without Tunnel), allow local access to `3100` and `8101` only as needed.
- Cloudflare Tunnel typically does **not** require opening public inbound ports on the host.
- Backend should remain internal/private; do not publish backend directly unless explicitly approved.
- Detailed step-by-step guide: `ops/runbooks/vanicore-public-access.md`

## Environment Examples
Use `apps/vanicore/infra/.env.example` as template for Compose values.

Key values for subdomain prep:
- `FRONTEND_PUBLIC_URL=https://vanicore.vanitech.pro`
- `VITE_API_BASE_URL=http://127.0.0.1:8101` (or your routed backend URL later)
- `BACKEND_CORS_ORIGINS=... ,https://vanicore.vanitech.pro`
- `PECS_INTERNAL_BASE_URL=http://pecs-backend:8000`

## Swarm Preparation (Later)
Swarm template file:
- `apps/vanicore/infra/docker-stack.yml`

Before deploying stack:
1. Build/tag images (`vanicore/backend:latest`, `vanicore/frontend:latest`).
2. Push to your registry if deploying across multiple nodes.
3. Initialize/join Swarm separately.
4. Deploy:

```bash
docker stack deploy -c apps/vanicore/infra/docker-stack.yml vanicore
```

Keep secrets/configs externalized (Docker secrets/configs) before production rollout.

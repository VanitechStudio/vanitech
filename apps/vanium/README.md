# Vanium Compatibility Workspace

This folder is a **safe umbrella workspace** for Vanium/PECS docs and developer entrypoints.

It does **not** replace or relocate existing apps. All implementation remains in the current folders.

## Structure

- Backend API: `apps/pecs/backend`
- Infra (Docker Compose, local services): `apps/pecs/infra`
- Admin frontend: `apps/pecs-admin/pecs-admin-ui`
- User frontend: `apps/pecs-user/pecs-user-ui`
- VaniCore stack: `apps/vanicore`

## Quick Start

From repo root (`/home/vawriel/vanitech`):

```bash
# Open menu helper
./apps/vanium/dev.sh
```

Menu options:

1. Start backend stack (`docker compose up -d` in `apps/pecs/infra`)
2. Start user frontend (`npm run dev` in `apps/pecs-user/pecs-user-ui`)
3. Start admin frontend (`npm run dev -- --port 3001` in `apps/pecs-admin/pecs-admin-ui`)
4. Show local health URLs

## Direct Commands

```bash
# 1) Backend stack
cd apps/pecs/infra
docker compose up -d

# 2) User frontend
cd apps/pecs-user/pecs-user-ui
npm run dev

# 3) Admin frontend (avoid port clash with user UI)
cd apps/pecs-admin/pecs-admin-ui
npm run dev -- --port 3001
```

## Local URLs

- User UI: `http://localhost:3000`
- Admin UI: `http://localhost:3001`
- Backend live health: `http://127.0.0.1:8001/health/live`
- Backend ready health: `http://127.0.0.1:8001/health/ready`
- MinIO live health: `http://127.0.0.1:9002/minio/health/live`
- MinIO console: `http://127.0.0.1:9003`

## Notes

- This compatibility layer is documentation + entrypoint only.
- No files are moved, renamed, or deleted.
- `dev.sh` avoids destructive Docker commands.

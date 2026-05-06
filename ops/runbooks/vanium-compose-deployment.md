# Vanium Compose Deployment Runbook

This runbook manages Vanium backend and frontend containers from a single Compose stack.

## Rebuild all Vanium services

```bash
cd /home/vawriel/vanitech/apps/pecs/infra
docker compose up -d --build pecs-backend vanium-user-ui vanium-admin-ui
```

## Rebuild only backend

```bash
cd /home/vawriel/vanitech/apps/pecs/infra
docker compose up -d --build pecs-backend
```

## Rebuild only Vanium User UI

```bash
cd /home/vawriel/vanitech/apps/pecs/infra
docker compose up -d --build vanium-user-ui
```

## Rebuild only Vanium Admin UI

```bash
cd /home/vawriel/vanitech/apps/pecs/infra
docker compose up -d --build vanium-admin-ui
```

## Check logs

```bash
docker logs -f vanium-user-ui
docker logs -f vanium-admin-ui
docker logs -f pecs-backend
```

## Check status

```bash
cd /home/vawriel/vanitech/apps/pecs/infra
docker compose ps
docker ps
```

## Health checks

```bash
curl http://127.0.0.1:8001/health/ready
curl -I http://127.0.0.1:3200
curl -I http://127.0.0.1:3210
```

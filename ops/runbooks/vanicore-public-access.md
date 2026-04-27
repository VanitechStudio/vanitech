# VaniCore Public Access via Cloudflare Tunnel (Phase 7D)

## Goal
Expose only VaniCore frontend publicly:
- `https://vanicore.vanitech.pro`

Keep backend internal/private:
- local/harness target: `http://127.0.0.1:8101`
- no direct public host/port exposure

PECS API exposure note:
- `api.vanitech.pro` is currently a legacy temporary public exposure.
- Target state: PECS API becomes internal-only behind Vanium frontend/private gateway routing.

## Current Local Targets
- Frontend (public tunnel target): `http://127.0.0.1:3100`
- Backend (private/local only): `http://127.0.0.1:8101`

## Cloudflare Tunnel Route
Create tunnel ingress/route:
- Hostname: `vanicore.vanitech.pro`
- Service: `http://127.0.0.1:3100`

Do not store Cloudflare credentials in this repo.

Example `cloudflared` ingress snippet (manual host config):
```yaml
ingress:
  - hostname: vanicore.vanitech.pro
    service: http://127.0.0.1:3100
  - service: http_status:404
```

Example manual commands (replace `<TUNNEL_NAME>`):
```bash
cloudflared tunnel route dns <TUNNEL_NAME> vanicore.vanitech.pro
cloudflared tunnel run <TUNNEL_NAME>
```

## DNS Reminder
Ensure DNS for `vanicore.vanitech.pro` is managed by Cloudflare and linked to your tunnel route.

## Firewall Note
When using Cloudflare Tunnel:
- you typically do not need to open public inbound ports on the host
- keep `3100` and `8101` loopback-bound unless you explicitly need LAN access

## Compose Exposure Verification
From repo root:
```bash
cd /home/vawriel/vanitech/apps/vanicore/infra
docker compose config
docker compose ps
```

Expected:
1. frontend published as `127.0.0.1:3100->4173`
2. backend published as `127.0.0.1:8101->8000`
3. no `0.0.0.0` public bind for VaniCore services

## Validation Steps
1. Local frontend responds:
```bash
curl -I http://127.0.0.1:3100
```

2. Public hostname responds after tunnel is active:
```bash
curl -I https://vanicore.vanitech.pro
```

3. Login smoke test:
- Open `https://vanicore.vanitech.pro`
- attempt login with known admin account
- verify dashboard loads

4. Confirm backend is still local/private only:
```bash
ss -ltn '( sport = :8101 )'
```
Expected local bind:
- `127.0.0.1:8101`

## Backend Privacy Reminder
- Keep backend private/internal; do not expose a direct public backend hostname unless explicitly approved.
- `BACKEND_CORS_ORIGINS` should include `https://vanicore.vanitech.pro` for browser-origin safety.
- Keep `api.vanitech.pro` temporarily while migration is incomplete; remove only after private routing/gateway migration is validated.

## Environment Reference
- `FRONTEND_PUBLIC_URL=https://vanicore.vanitech.pro`
- `VITE_API_BASE_URL=http://127.0.0.1:8101` (current safe local/private default)
- `BACKEND_CORS_ORIGINS=...,https://vanicore.vanitech.pro`

Important:
- This frontend currently uses `VITE_API_BASE_URL` directly in browser API calls.
- If remote users need login over public hostname, keep backend private by using a controlled private path (for example Cloudflare Access/Zero Trust design) instead of opening backend host ports publicly.
- `api.vanitech.pro` decommission should be planned as a separate controlled change window after Vanium frontend/API integration no longer depends on public API exposure.

## Rollback
If public access must be disabled quickly:
1. Remove/disable tunnel route for `vanicore.vanitech.pro`
2. Remove/disable DNS mapping for that hostname
3. Confirm:
```bash
curl -I https://vanicore.vanitech.pro
```
should fail or return Cloudflare disabled/not routed response.

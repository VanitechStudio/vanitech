# Firewall and Exposure

## Current status
- UFW enabled
- Only SSH allowed inbound
- XRDP disabled
- PECS backend bound to localhost only
- MinIO API and console bound to localhost only
- VaniCore frontend bound to localhost (`127.0.0.1:3100`)
- VaniCore backend bound to localhost (`127.0.0.1:8101`)
- Public access flows through Cloudflare Tunnel

## Public exposure map (tunnel)
- `vanicore.vanitech.pro` -> `http://127.0.0.1:3100` (public frontend only)
- `api.vanitech.pro` -> `http://127.0.0.1:8001` (legacy temporary PECS API exposure)
- `admin.vanitech.pro` -> `http://127.0.0.1:3000` (existing)
- `pecs.vanitech.pro` -> `http://127.0.0.1:3001` (existing)

## Policy
- Do not expose VaniCore backend publicly.
- Do not expose PECS internal endpoints publicly.
- Keep public ingress at Cloudflare Tunnel layer.
- Cloudflare Tunnel generally avoids opening public inbound ports on the host.

## Legacy API plan
- `api.vanitech.pro` remains temporary to avoid breaking current clients.
- Future target: PECS API internal-only behind Vanium frontend/private gateway routing.
- Remove `api.vanitech.pro` only after migration validation and rollback plan are ready.

## Notes
- Do not expose backend or MinIO directly to the internet
- Keep Cloudflare Tunnel as the public ingress layer

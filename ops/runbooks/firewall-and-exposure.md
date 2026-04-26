# Firewall and Exposure

## Current status
- UFW enabled
- Only SSH allowed inbound
- XRDP disabled
- PECS backend bound to localhost only
- MinIO API and console bound to localhost only
- Public access flows through Cloudflare Tunnel

## Notes
- Do not expose backend or MinIO directly to the internet
- Keep Cloudflare Tunnel as the public ingress layer
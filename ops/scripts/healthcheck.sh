#!/usr/bin/env bash
set -euo pipefail

echo "== Docker =="
docker ps

echo
echo "== Cloudflared =="
systemctl is-active cloudflared || true

echo
echo "== Fail2ban =="
systemctl is-active fail2ban || true
sudo fail2ban-client status sshd || true

echo
echo "== Local services =="
ss -tulpn | grep -E ':22|:8001|:9002|:9003' || true

echo
echo "== Local HTTP checks =="
curl -sS http://127.0.0.1:8001/health/ready || true
curl -sS http://127.0.0.1:9002/minio/health/live || true

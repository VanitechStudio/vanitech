#!/usr/bin/env bash
set -euo pipefail

REAL_USER="${SUDO_USER:-$USER}"
REAL_HOME="$(getent passwd "$REAL_USER" | cut -d: -f6)"

TS="$(date +%F_%H%M%S)"
DEST="$REAL_HOME/vanitech/ops/backups/$TS"

mkdir -p "$DEST"
mkdir -p "$DEST/pecs"
mkdir -p "$DEST/host"

echo "== Creating backup at: $DEST =="

echo
echo "== Backing up PECS project files =="
cp "$REAL_HOME/vanitech/pecs/infra/docker-compose.yml" "$DEST/pecs/docker-compose.yml.bak" 2>/dev/null || true
cp "$REAL_HOME/vanitech/pecs/backend/.env" "$DEST/pecs/backend.env.bak" 2>/dev/null || true

echo
echo "== Backing up host configs =="
cp /etc/ssh/sshd_config "$DEST/host/sshd_config.bak"
cp -r /etc/ssh/sshd_config.d "$DEST/host/sshd_config.d.bak"
cp -r /etc/ufw "$DEST/host/ufw.bak"
cp /etc/default/ufw "$DEST/host/ufw_default.bak" 2>/dev/null || true
cp /etc/cloudflared/config.yml "$DEST/host/cloudflared-config.yml.bak" 2>/dev/null || true
cp /etc/fail2ban/jail.local "$DEST/host/fail2ban-jail.local.bak" 2>/dev/null || true

echo
echo "== Writing manifest =="
cat > "$DEST/manifest.txt" <<MANIFEST
Backup timestamp: $TS
Host: $(hostname)
User: $REAL_USER

Included:
- PECS docker compose
- PECS backend env (if readable)
- SSH config
- SSH include dir
- UFW config
- cloudflared config (if present)
- fail2ban jail.local (if present)
MANIFEST

echo
echo "== Backup contents =="
find "$DEST" -maxdepth 3 -type f | sort

chown -R "$REAL_USER:$REAL_USER" "$DEST"
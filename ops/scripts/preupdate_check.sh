#!/usr/bin/env bash
set -euo pipefail

echo "== Backup run =="
"$HOME/vanitech/ops/scripts/backup_v1.sh"

echo
echo "== Health check =="
sudo "$HOME/vanitech/ops/scripts/healthcheck.sh"

echo
echo "== Pending updates =="
sudo apt update >/dev/null
apt list --upgradable || true

echo
echo "== Reboot required flag =="
if [ -f /var/run/reboot-required ]; then
  echo "REBOOT REQUIRED"
else
  echo "NO REBOOT REQUIRED"
fi

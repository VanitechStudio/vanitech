# Patch Plan

## Purpose
Safe host update routine for the PECS server.

## Principles
- Do not patch during active feature work unless necessary
- Take a config backup before updates
- Prefer controlled updates over ad-hoc upgrades
- Reboot only when a reboot-required signal exists or kernel/security updates justify it

## Pre-update checklist
1. Confirm SSH key login works
2. Confirm backup_v1.sh runs successfully
3. Confirm healthcheck.sh passes
4. Confirm public routes are healthy
5. Confirm cloudflared, fail2ban, and docker are active

## Update flow
### 1. Refresh package metadata
sudo apt update

### 2. Review pending packages
apt list --upgradable

### 3. Apply safe package upgrades
sudo apt upgrade -y

### 4. Clean old packages if appropriate
sudo apt autoremove -y

### 5. Check if reboot is required
[ -f /var/run/reboot-required ] && echo "REBOOT REQUIRED" || echo "NO REBOOT REQUIRED"

## Post-update validation
- sudo ~/vanitech/ops/scripts/healthcheck.sh
- curl -sS http://127.0.0.1:8001/health/live
- curl -sS https://api.vanitech.pro/health/live
- curl -I https://admin.vanitech.pro
- curl -I https://pecs.vanitech.pro

## Reboot decision
Only reboot if:
- /var/run/reboot-required exists
- kernel / core security updates justify it
- you are available to run the reboot-readiness validation

## Suggested routine
- Security checks weekly
- Controlled upgrade window weekly or biweekly
- Reboot only when necessary

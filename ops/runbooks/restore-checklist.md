# Restore Checklist

## Purpose
Checklist to recover the PECS host after config loss, service failure, or controlled rebuild.

## Core restore order
1. Restore SSH access
2. Restore UFW rules
3. Restore cloudflared config
4. Restore Docker and PECS compose
5. Restore backend env
6. Start containers
7. Validate public endpoints
8. Validate fail2ban and health checks

## Required backup materials
- latest backup folder from ~/vanitech/ops/backups/
- host/sshd_config.bak
- host/sshd_config.d.bak/
- host/ufw.bak/
- host/ufw_default.bak
- host/cloudflared-config.yml.bak
- host/fail2ban-jail.local.bak
- pecs/docker-compose.yml.bak
- pecs/backend.env.bak

## Restore commands (reference)
### SSH
sudo cp BACKUP_PATH/host/sshd_config.bak /etc/ssh/sshd_config
sudo cp -r BACKUP_PATH/host/sshd_config.d.bak/* /etc/ssh/sshd_config.d/
sudo sshd -t
sudo systemctl reload ssh || sudo systemctl reload ssh.socket

### UFW
sudo cp BACKUP_PATH/host/ufw_default.bak /etc/default/ufw
sudo cp -r BACKUP_PATH/host/ufw.bak/* /etc/ufw/
sudo ufw status verbose

### cloudflared
sudo cp BACKUP_PATH/host/cloudflared-config.yml.bak /etc/cloudflared/config.yml
sudo systemctl restart cloudflared
systemctl status cloudflared --no-pager -n 20

### fail2ban
sudo cp BACKUP_PATH/host/fail2ban-jail.local.bak /etc/fail2ban/jail.local
sudo systemctl restart fail2ban
sudo fail2ban-client status sshd

### PECS compose + env
cp BACKUP_PATH/pecs/docker-compose.yml.bak ~/vanitech/pecs/infra/docker-compose.yml
cp BACKUP_PATH/pecs/backend.env.bak ~/vanitech/pecs/backend/.env

### containers
cd ~/vanitech/pecs/infra
docker compose up -d
docker compose ps

## Post-restore validation
- SSH login works with key
- sudo ~/vanitech/ops/scripts/healthcheck.sh passes
- curl -sS http://127.0.0.1:8001/health/live returns OK JSON
- curl -sS https://api.vanitech.pro/health/live returns OK JSON
- admin.vanitech.pro returns 200
- pecs.vanitech.pro returns 200

## Notes
- Keep at least one working local SSH key before restoring SSH configs
- Never restore blindly without checking backup timestamp
- Prefer latest known-good backup, not just latest backup

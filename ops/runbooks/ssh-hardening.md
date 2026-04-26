# SSH Hardening

## Current status
- Root login disabled
- PasswordAuthentication disabled
- PubkeyAuthentication enabled
- X11Forwarding disabled
- Fail2ban protects sshd

## Notes
- Keep at least one working SSH key on a trusted client
- Do not remove the last known-good key without testing a replacement

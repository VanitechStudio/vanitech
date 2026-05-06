# Vanium Admin Security Runbook

## Purpose
This runbook defines the minimum security posture for `vpanel.vanium.cloud` as an internal system admin panel.

Vanium Admin is for internal Vanium operations only. It is not a public user-facing app.

## Double-Auth Model (Required)

Vanium Admin intentionally uses two authentication layers:

1. Cloudflare Access (edge gate for host access).
2. Vanium Admin native email/password login (backend JWT for application authorization).

Cloudflare Access does not replace native JWT auth for admin routes or APIs.

## Required Access Model

1. Cloudflare Tunnel remains the ingress path for `vpanel.vanium.cloud`.
2. Cloudflare Access should protect `vpanel.vanium.cloud` before requests reach the app.
3. Backend role authorization (`admin`/`master_admin`) remains mandatory even when Cloudflare Access is enabled.

## Cloudflare Access Recommendation

Use a Cloudflare Access application policy for `vpanel.vanium.cloud`:

1. Create an Access app for hostname `vpanel.vanium.cloud`.
2. Require identity provider authentication (Google/Microsoft/Okta as available).
3. Add an allowlist policy for approved admin emails or admin group membership.
4. Enable short session duration for admin panel access.
5. Keep emergency bypass policy disabled by default.

## Allowed Admin Emails Policy

Maintain a controlled allowlist for panel access:

1. Only active Vanitech internal admins should be included.
2. Remove stale, contractor, or inactive accounts immediately.
3. Review allowlist at least weekly during beta.

## Emergency Recovery / Local LAN Access

For outage recovery, keep a documented LAN fallback:

1. Local service endpoint: `http://127.0.0.1:3210` on master host.
2. Use only from trusted internal network or direct host shell.
3. Do not expose LAN fallback publicly.
4. Keep backend role checks enabled at all times.

## DNS and Tunnel Notes

1. `vpanel.vanium.cloud` DNS should point to Cloudflare Tunnel.
2. Tunnel ingress must map to `http://127.0.0.1:3210`.
3. Validate tunnel health after restart/redeploy.
4. If Cloudflare route is unavailable, verify local container first, then tunnel status.

## Beta Readiness Checklist

Before declaring beta-ready:

1. Cloudflare Access is enabled and tested with deny-by-default policy.
2. Admin email allowlist is reviewed and current.
3. Backend docs endpoints are disabled in production (`ENABLE_API_DOCS=false`).
4. Admin panel login throttling is active.
5. Admin audit events are visible for:
   - admin login success/failure
   - admin permission denied
   - user lifecycle mutations (create/suspend/delete/restore/hard-delete)
6. Local fallback recovery steps are documented and tested.
7. Backend role checks confirmed with non-admin token (must be denied).

## Security Boundary Reminder

Cloudflare Access is a perimeter control, not a replacement for backend authorization.

All `/api/v1/admin/*` routes must continue to enforce backend role checks (`admin` or `master_admin`).

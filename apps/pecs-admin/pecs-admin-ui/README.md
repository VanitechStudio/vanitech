# PECS Admin UI

Modern admin panel for the PECS backend, built with Next.js App Router, TypeScript, Tailwind, and a small shared UI system.

## Run locally

1. Install dependencies:

```bash
npm install
```

2. Create your environment file:

```bash
cp .env.example .env.local
```

3. Start the development server:

```bash
npm run dev
```

The app runs on `http://localhost:3000` by default and expects the PECS backend to be available at `NEXT_PUBLIC_API_URL`.

## Current frontend coverage

- Auth login and token-based route protection
- Premium app shell with sidebar, topbar, breadcrumbs, and PECS branding
- Dashboard connected to users, audit logs, and health checks
- Users page connected to admin list and set-plan endpoints
- Audit logs page connected to the live audit stream
- Settings page with environment and health visibility
- Placeholder PECS-specific views for storage, rooms, approvals, and trash

## Verified backend routes used

- `POST /api/v1/auth/login`
- `GET /api/v1/admin/users`
- `POST /api/v1/admin/users/{user_id}/set-plan`
- `GET /api/v1/audit`
- `GET /health/live`
- `GET /health/ready`

## Notes

- The current admin user endpoint only exposes `email`, `public_id`, `id`, and `plan`, so the UI avoids inventing role, storage, or created-at data.
- Rooms, approvals, storage explorer, and trash have real backend routes in progress, but the full UI wiring should stay contract-driven in the next implementation pass.

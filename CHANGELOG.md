# Changelog

All notable changes to the Elvera platform will be documented in this file.

Format based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
This project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

- **`0.x.x`** — pre-launch development
- **`1.0.0`** — production launch
- Post-launch: `MAJOR.MINOR.PATCH` (breaking.feature.fix)

---

## [0.2.0] - 2026-05-12

First end-to-end vertical slice. EPIC 1 (Foundations & CI/CD) and EPIC 2 (Auth, Identity, Workspace) shipped, plus the marketing landing page and the first iteration of the app shell.

### Added

#### Foundations & CI/CD (EPIC 1)

- ESLint flat config + Prettier with shared root configs; `lint`, `format`, `format:check` scripts.
- `.env.example` templates for `apps/api` and `apps/web` with placeholder secrets and per-environment guidance.
- `/health` endpoint now exercises MySQL (`SELECT 1`) and Redis (`PING`), returning `503` if either dependency is down.
- `/v1/ping` public liveness endpoint for smoke tests and deploy gates.
- Sentry integration on API (`@sentry/node`) and web (`@sentry/react`), gated on env DSN — no-op when unset, dynamically imported so the package is optional.
- GitHub Actions **CI** workflow: lint, Prettier check, API tests with MySQL 8 + Redis 7 service containers, SPA build, API syntax check.
- GitHub Actions **deploy** workflow: rsync to host, `npm ci --omit=dev`, run migrations with env loaded from `/etc/elvera/<env>.env`, restart systemd unit, `/health` gate. Staging on merge-to-develop, production on GitHub release.
- Nginx vhosts for `elveraone.com` (apex landing), `app.elveraone.com` (prod SPA + /v1 proxy), and `staging.elveraone.com` (staging SPA + /v1 proxy).
- Systemd units `elvera-api-prod.service` and `elvera-api-staging.service` with hardening (`NoNewPrivileges`, `ProtectSystem=strict`, `ProtectHome`, `PrivateTmp`).
- Operational runbooks: `first-deploy.md` (one-time host setup) and `rotate-secrets.md` (credential rotation playbook).
- CODEOWNERS, `REDIS_DB` env var support so staging/prod can share a Redis daemon without key collisions.

#### Auth, Identity, Workspace (EPIC 2)

- User registration with email verification, login, refresh-token rotation with reuse-detection, logout, forgot/reset password.
- "Keep me signed in" — refresh-token cookie maxAge respects the toggle (30 days vs session-only).
- MFA (TOTP) setup wizard (Scan → Verify → Backup codes), 2FA-aware login flow, recovery codes download, MFA disable.
- Active sessions list + revoke with **immediate logout** (authorize middleware checks session liveness in Redis per request, not just JWT expiry).
- Profile editing, change password (invalidates all sessions), notification preferences matrix.
- Workspace creation, switching, invite flow with email; member listing, role changes, removal.
- Business settings: workspace name, currency, financial year start, GST registration, feature toggles.
- Multi-tenancy isolation integration tests covering members, invites, business settings, sessions, and cross-workspace reads.

#### App shell + features

- Marketing landing page at `/welcome` and apex `elveraone.com` (15 sections: nav, hero, modules, features, metrics, integrations, pricing, testimonial, compare, security, FAQ, CTA, footer).
- Unified `/settings` page with 7 tabs (profile, general, billing, members, security, integrations, notifications) and URL-driven tab state.
- Onboarding flow (V3 split layout, live preview windows).
- Dashboard V1 with Apache eCharts (revenue vs expenses bar, AR donut, sparklines, recent orders, low-stock, quick actions).
- AppLayout shell: sticky topbar, ⌘K command palette, bell notifications drawer, help + keyboard-shortcuts modals.
- AuthLayout glass variant, shared `CheckInbox` screen with cooldown-then-resend banner.
- TanStack Query for workspace and auth data; code-splitting on Dashboard, Settings, Landing routes.

### Changed

- Express now trusts loopback for `X-Forwarded-For` so `req.ip` reflects real client IPs through Nginx (active-sessions list shows real IPs, not `::ffff:127.0.0.1`).
- Deploy workflow restructured to mirror the monorepo on the host (`apps/api/`, `packages/shared/`, root `package.json` + `package-lock.json`) so `npm ci` resolves workspaces correctly.
- Systemd `WorkingDirectory` updated to `/var/www/elvera/<env>/apps/api`.
- Rate limits made env-aware (2000/min global in dev, 200/min in prod) and applied selectively to auth endpoints.

### Fixed

- Member listing showed "Unnamed" — API returns `user.name` nested under each membership row.
- GST registration and financial-year toggles weren't persisting due to field-name mismatch (`gst_registered` → `is_gst_registered`).
- `/auth/me` now includes `mfa_enabled` so the Security tab reflects current 2FA status.
- Revoking a session no longer logs out the revoker (idempotent — no 401 on already-revoked session).
- Integration logos in Slack/Klaviyo tiles use a glyph fallback when the CDN icon 404s.

### Security

- Argon2id password hashes; refresh tokens stored as SHA-256 hashes only.
- Session liveness checked in Redis on every authenticated request (revoking a session takes effect immediately, not at access-token expiry).
- Cookies: HTTP-only, signed, `Secure`, host-scoped per environment (no `Domain=.elveraone.com`); staging and prod cookies cannot cross-contaminate.
- CORS allowlist per environment; no wildcard in staging or prod.

---

## [0.1.0] - 2026-05-06

### Added

- Initial project scaffold: monorepo with npm workspaces
- API structure: Express modules with routes / controller / service / repository layers
- Web structure: React feature folders with shared components, hooks, layouts
- Shared package: zod schemas and helpers
- Infrastructure: Docker Compose for local MySQL, Redis, Mailhog
- Environment setup: local, staging, production with per-environment config
- CI/CD: GitHub Actions workflow placeholder
- Project documentation: README, CHANGELOG

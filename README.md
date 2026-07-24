# Elvera

Integrated small,medium-business platform combining eCommerce, sales and invoicing, accounting (Australian GST + BAS), banking and reconciliation, CRM and marketing, optional payroll, and SaaS subscription billing.

## Tech Stack

| Layer                     | Technology                                                                   |
| ------------------------- | ---------------------------------------------------------------------------- |
| API                       | Node.js LTS, JavaScript (ES2022 modules), Express 4.x                        |
| Validation                | zod (shared between web and api via `packages/shared`)                       |
| Database                  | MySQL 8.x, Sequelize ORM + migrations                                        |
| Cache / Sessions / Queues | Redis 7.x (ioredis), BullMQ                                                  |
| Web                       | React 18 (JSX), Vite, Tailwind CSS, Radix UI, TanStack Query, Apache eCharts |
| Auth                      | JWT access tokens + refresh tokens (HTTP-only cookies)                       |
| Payments                  | Stripe (Checkout + Webhooks)                                                 |
| Bank Feeds                | Basiq (AU primary), Plaid (optional)                                         |
| Email                     | SendGrid / Postmark (adapter pattern)                                        |
| SMS                       | Twilio (AU sender id)                                                        |
| Object Storage            | S3-compatible (AWS S3 / Cloudflare R2 / Wasabi)                              |
| Observability             | pino, Sentry, OpenTelemetry                                                  |

## Repository Layout

```
elvera/
├── apps/
│   ├── api/                                Express API + BullMQ workers
│   │   ├── package.json
│   │   └── src/
│   │       ├── lib/                        Config, logger (pino), errors, IDs (ulid), encryption (AES-256-GCM), Redis client
│   │       ├── middleware/                 authenticate, workspace, require-role, validate (zod), rate-limit, idempotency, audit, error-handler
│   │       ├── modules/                   Domain modules — each contains routes / controller / service / repository
│   │       │   ├── auth/                  Register, login, refresh, logout, forgot/reset password, MFA
│   │       │   ├── workspace/             Workspace CRUD, members, invites, business settings
│   │       │   ├── product/               Products, variations, inventory, discount codes, images (S3 presign)
│   │       │   ├── storefront/            Store pages, blocks (CMS), store settings, theme
│   │       │   ├── order/                 Orders, line items, checkout sessions
│   │       │   ├── invoice/               Invoices, line items, send/mark-paid, PDF generation
│   │       │   ├── account/               Chart of accounts, default AU COA seeding
│   │       │   ├── journal/               Journal entries, transactions, posting service
│   │       │   ├── bank/                  Bank accounts, imported transactions, reconciliation, rules engine
│   │       │   ├── crm/                   Customers, interactions, segments
│   │       │   ├── campaign/              Email/SMS campaigns, sends, unsubscribe
│   │       │   ├── pos/                   Point of sale (atomic order + invoice + GL posting)
│   │       │   ├── expense/               Expenses, receipt attachments, GL posting
│   │       │   ├── purchase-order/        POs, line items, stock receive
│   │       │   ├── payroll/               Staff, payruns, super contributions (AU, encrypted PII)
│   │       │   ├── billing/               SaaS subscription management, Stripe webhooks
│   │       │   ├── ai/                    LLM-powered storefront editing, product copy (server-side only)
│   │       │   └── public/                Unauthenticated routes: storefront, product listing, checkout, unsubscribe
│   │       ├── integrations/              Third-party adapters (swappable by config)
│   │       │   ├── stripe/                Payments, subscriptions, webhook signature verification
│   │       │   ├── basiq/                 AU bank feeds
│   │       │   ├── plaid/                 Non-AU bank feeds (feature-flagged)
│   │       │   ├── email/                 SendGrid / Postmark / SES adapter
│   │       │   ├── sms/                   Twilio (AU sender ID)
│   │       │   ├── llm/                   Anthropic / OpenAI adapter
│   │       │   └── s3/                    S3-compatible presigned URL generation
│   │       ├── queues/                    BullMQ workers: emails, sms, basiq-sync, plaid-sync, stripe-reconcile, reports
│   │       ├── db/
│   │       │   ├── models/                Sequelize model definitions
│   │       │   ├── migrations/            Sequelize forward-only migrations
│   │       │   └── seeds/                 Dev seed data
│   │       └── emails/                    Email templates (MJML/HTML)
│   └── web/                               React SPA (Vite, JSX)
│       ├── package.json
│       └── src/
│           ├── components/ui/             Shared UI primitives (Radix/shadcn, accessible)
│           ├── features/                  Feature folders — each owns its routes, components, hooks, API calls
│           │   ├── auth/                  Login, register, verify, forgot/reset password
│           │   ├── dashboard/             Overview, metrics, recent activity
│           │   ├── storefront/            CMS page builder, block editor, store settings
│           │   ├── catalog/               Products, variations, inventory, discounts
│           │   ├── orders/                Order list, detail, status management
│           │   ├── invoices/              Invoice CRUD, send, mark paid
│           │   ├── accounting/            Chart of accounts, journals, reports (P&L, balance sheet, BAS)
│           │   ├── banking/               Bank accounts, transaction import, reconciliation
│           │   ├── crm/                   Customers, interactions, segments
│           │   ├── campaigns/             Email/SMS campaign builder, send, analytics
│           │   ├── pos/                   Point of sale interface
│           │   ├── expenses/              Expense tracking, receipt upload
│           │   ├── purchase-orders/       PO management, stock receiving
│           │   ├── payroll/               Staff, payruns, super (conditional on has_staff)
│           │   ├── billing/               Subscription management, plan selection
│           │   └── settings/              Workspace settings, members, business config
│           ├── hooks/                     Shared React hooks
│           ├── layouts/                   Page layouts (authenticated, public, storefront)
│           ├── lib/                       API client (fetch + cookie auth + CSRF), query client, formatters, cn() helper
│           └── routes/                    react-router v6 route table
├── packages/
│   └── shared/                            Zod schemas + JS helpers shared by web + api
│       ├── package.json
│       └── src/
│           ├── schemas/                   Validation schemas (user, workspace, product, order, invoice, account, etc.)
│           └── helpers/                   Shared utilities (currency formatting, date helpers, etc.)
├── infra/
│   ├── docker-compose.yml                 MySQL 8, Redis 7, Mailhog (dev)
│   ├── deploy/                            Deploy scripts / IaC notes
│   └── runbooks/                          Operational runbooks (cutover, restore, on-call)
├── docs/
│   └── adr/                               Architecture Decision Records
├── .github/workflows/                     CI (lint, test, build) + CD (staging on develop, production from main)
├── .gitignore
├── .nvmrc                                 Node 20 LTS
└── package.json                           npm workspaces root
```

### Module internal structure

Each backend module in `apps/api/src/modules/<domain>/` follows a layered pattern:

```
modules/product/
├── product.routes.js          Route definitions (Express Router, middleware wiring)
├── product.controller.js      HTTP layer — parse request, call service, format response
├── product.service.js         Business logic — validation rules, orchestration, domain events
└── product.repository.js      Data access — Sequelize queries, never exposed outside module
```

- **Routes** declare the endpoint, attach validation (zod), auth, and role middleware, then delegate to the controller.
- **Controllers** handle HTTP concerns only (status codes, response shape). No business logic.
- **Services** contain all business rules and orchestrate across repositories and integrations. Unit-testable without HTTP.
- **Repositories** encapsulate Sequelize queries. Always filter by `workspace_id`. No raw SQL concatenation.

Models are defined centrally in `apps/api/src/db/models/` and referenced by repositories.

## Prerequisites

- **Node.js** LTS (version pinned in `.nvmrc`)
- **Docker** and **Docker Compose** (for local MySQL, Redis, Mailhog)
- **npm** (workspaces used for monorepo management)

## Getting Started

```bash
# Install dependencies
npm ci

# Start infrastructure (MySQL, Redis, Mailhog)
docker compose -f infra/docker-compose.yml up -d

# Run database migrations
npm run migrate -w apps/api

# Seed development data
npm run seed -w apps/api

# Start API and Web in parallel
npm run dev
```

The API runs at `http://localhost:3000` and the web app at `http://localhost:5173` by default.

## Scripts

### Local development

| Command           | Description                                  |
| ----------------- | -------------------------------------------- |
| `npm run dev`     | Start API (with --watch) and Web dev servers |
| `npm run migrate` | Run migrations against local DB              |
| `npm run seed`    | Seed local dev data                          |
| `npm test`        | Run lint + unit + integration tests          |
| `npm run lint`    | Run ESLint across all workspaces             |

### Staging

| Command                   | Description                         |
| ------------------------- | ----------------------------------- |
| `npm run build:staging`   | Build web app with staging env vars |
| `npm run start:staging`   | Start API against staging DB/Redis  |
| `npm run migrate:staging` | Run migrations against staging DB   |

### Production

| Command                | Description                            |
| ---------------------- | -------------------------------------- |
| `npm run build:prod`   | Build web app with production env vars |
| `npm run start:prod`   | Start API against production DB/Redis  |
| `npm run migrate:prod` | Run migrations against production DB   |

## Environments

| Environment    | Branch           | Database                  | Redis                     | Stripe    | Deploy                                    |
| -------------- | ---------------- | ------------------------- | ------------------------- | --------- | ----------------------------------------- |
| **Local**      | feature branches | Local MySQL 8 (Docker)    | Local Redis 7 (Docker)    | Test keys | Manual (`npm run dev`)                    |
| **Staging**    | `develop`        | Staging MySQL instance    | Staging Redis instance    | Test keys | Auto on merge to `develop`                |
| **Production** | `main`           | Production MySQL instance | Production Redis instance | Live keys | Manual promotion from `main` (tag-driven) |

Each environment is fully isolated — separate database, separate Redis, separate Stripe keys, separate S3 bucket, separate Basiq/Plaid credentials, separate email/SMS provider keys.

### Local development

Local runs entirely on your machine via Docker containers for infrastructure:

```bash
# Start local MySQL, Redis, and Mailhog
docker compose -f infra/docker-compose.yml up -d
```

- **MySQL** — `localhost:3306`, database `elvera_dev`
- **Redis** — `localhost:6379`
- **Mailhog** — `localhost:8025` (web UI for email testing)

Configure via `apps/api/.env` and `apps/web/.env` (copied from `.env.example`).

### Staging

- Deployed automatically on merge to `develop` via GitHub Actions
- Connects to staging MySQL and staging Redis (remote instances)
- Uses Stripe **test** keys, Basiq **sandbox**, email provider sandbox/test mode
- Used for QA, integration testing, and demo

### Production

- Deployed manually by promoting a tag from `main` with approval
- Connects to production MySQL and production Redis (remote instances)
- Uses Stripe **live** keys, Basiq **production**, real email/SMS delivery
- Secrets sourced from a secrets manager (AWS Secrets Manager, Doppler, or Vault) — never from `.env` files on disk

## Environment Variables

Environment variables use `SCREAMING_SNAKE_CASE`. Browser-exposed values must use the `VITE_` prefix and contain only public-safe values.

Copy `.env.example` to `.env` in each app and fill in local values. **Never commit `.env` files or real secrets.**

Key variables that differ per environment:

| Variable                | Local                   | Staging                         | Production                   |
| ----------------------- | ----------------------- | ------------------------------- | ---------------------------- |
| `NODE_ENV`              | `development`           | `staging`                       | `production`                 |
| `DB_HOST`               | `localhost`             | staging DB host                 | production DB host           |
| `DB_NAME`               | `elvera_dev`            | `elvera_staging`                | `elvera_prod`                |
| `REDIS_HOST`            | `localhost`             | staging Redis host              | production Redis host        |
| `STRIPE_SECRET_KEY`     | `sk_test_...`           | `sk_test_...`                   | `sk_live_...`                |
| `STRIPE_WEBHOOK_SECRET` | local webhook secret    | staging webhook secret          | production webhook secret    |
| `BASIQ_API_KEY`         | sandbox key             | sandbox key                     | production key               |
| `S3_BUCKET`             | `elvera-dev`            | `elvera-staging`                | `elvera-prod`                |
| `EMAIL_API_KEY`         | Mailhog (no key)        | sandbox/test key                | production key               |
| `CORS_ALLOWLIST`        | `http://localhost:5173` | `https://staging.elveraone.com` | `https://app.elveraone.com/` |

## Git Workflow

- **`main`** -- production-ready, tag-driven deploys to production
- **`develop`** -- integration branch, auto-deploy to staging on merge
- Feature branches off `develop`, squash-merged via PR
- PRs must pass CI (ESLint, unit tests, integration tests, build) before merge
- Link the Jira ticket key in PR title or body

## Versioning

This project uses [Semantic Versioning](https://semver.org/): `MAJOR.MINOR.PATCH`

- **`0.x.x`** -- pre-launch development phase
- **`1.0.0`** -- production launch
- Post-launch: breaking changes bump MAJOR, new features bump MINOR, bug fixes bump PATCH

All version bumps sync across root, `@elvera/api`, `@elvera/web`, and `@elvera/shared`.

| Command                 | Description                                 |
| ----------------------- | ------------------------------------------- |
| `npm run version:patch` | Bump patch (0.1.0 → 0.1.1), commit, and tag |
| `npm run version:minor` | Bump minor (0.1.0 → 0.2.0), commit, and tag |
| `npm run version:major` | Bump major (0.1.0 → 1.0.0), commit, and tag |

After bumping, update `CHANGELOG.md` with what changed under the new version heading. Tags follow the format `v0.1.0`, `v0.2.0`, etc.

Production deploys are triggered by pushing a tag from `main`:

```bash
git checkout main
git merge develop
npm run version:minor
git push origin main --tags
```

## License

Proprietary. All rights reserved.

# Changelog

All notable changes to the Elvera platform will be documented in this file.

Format based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
This project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

- **`0.x.x`** — pre-launch development
- **`1.0.0`** — production launch
- Post-launch: `MAJOR.MINOR.PATCH` (breaking.feature.fix)

---

## [Unreleased]

### Added — pluggable email providers + Twilio SMS opt-out (CRM-6.x)

- **Email provider abstraction.** `integrations/email` is now a registry of adapters — **SendGrid**, **Postmark** (REST), **AWS SES** (`@aws-sdk/client-sesv2`, raw-MIME for attachments), plus **SMTP** (dev/Mailhog) and **noop** (tests) — all behind the unchanged `sendEmail(opts) → { messageId }` contract. **Switching providers is a config change** (`EMAIL_PROVIDER` + that provider's key: `EMAIL_API_KEY` / `POSTMARK_SERVER_TOKEN` / `SES_REGION`+AWS creds). Adapters init lazily on first send, so a missing key no longer crashes boot.
- **Shared email layout** (`emails/layout.js`) + a **campaign template** (`emails/campaign.js`) with a compliant unsubscribe footer; the campaign worker now renders through it instead of inline HTML.
- **Twilio SMS adapter** keeps the AU sender id (`TWILIO_SENDER_ID`) and adds X-Twilio-Signature validation + STOP/START keyword detection.
- **Inbound STOP webhook** — `POST /v1/webhooks/twilio/sms` (signature-verified, like the Stripe webhook) sets `customers.unsubscribed_at`; START clears it. New `unsubscribed_at` column; campaign audience resolution now excludes any opted-out customer regardless of `marketing_consent`. Set `TWILIO_WEBHOOK_URL` to the exact public URL so signature checks aren't fooled by the reverse proxy.
- **Per-workspace SMS sender + scoped opt-out.** New `business_settings.sms_sender_id` (settable via the business-settings update). Campaign SMS sends From the workspace's sender when set; an inbound STOP to a workspace-owned number scopes the opt-out to that workspace, while a STOP to the shared platform sender stays platform-wide so it's always honoured.

### Added — Email & SMS campaigns (CRM-6.x)

One-off email and SMS marketing campaigns. CRUD at `/v1/campaigns` (`GET`/`POST`/`GET :id`/`PATCH`/`DELETE`, RBAC: viewer reads, member writes, admin deletes) plus `POST /v1/campaigns/:id/send`. A campaign targets all consented customers or a saved segment (criteria or static), on the `email` or `sms` channel, with `{{first_name}}`/`{{store_name}}`/etc. personalization.

- Sends run through the platform's **first BullMQ worker**: a `prepare` job resolves the audience and writes one `campaign_sends` row per recipient (UNIQUE `(campaign_id, customer_id)` → idempotent, no double-sends on retry), then fans out one `deliver` job per recipient. Each deliver records the provider message id; transient failures retry with exponential backoff, permanent (4xx) failures are recorded terminally. Marketing consent is required (AU Spam Act 2003); unreachable recipients are skipped. Future `scheduled_for` enqueues a delayed send.
- New worker process: `npm run dev:worker` (local) / `worker:staging` / `worker:prod` — runs `src/worker.js` separately from the API. **Deploy needs a new systemd unit** for the worker.
- New SMS adapter (`integrations/sms`, Twilio via REST, no-op in test/credential-less envs); `sendEmail` now returns `{ messageId }`.

### Added — exact-match invoice PDF via headless Chrome (INV-106)

The invoice PDF now renders the **same React template the merchant sees on screen**, so the download/email matches the chosen design pixel-for-pixel (fonts, colours, layout) instead of an approximation. The template is pre-bundled at build time (`npm run pdf:bundle`, committed as `invoice-templates.bundle.mjs`) so the API needs no `apps/web/src` at runtime; it renders via `react-dom/server` + a generated Tailwind print stylesheet and prints with `puppeteer-core` driving system Chrome. Falls back to the lightweight PDFKit renderer when Chrome is unavailable, so invoicing never breaks. Configure with `PUPPETEER_EXECUTABLE_PATH` / `INVOICE_PDF_ENGINE`. After changing the templates, regenerate both assets with `npm run pdf:assets -w apps/api`.

- Fixed: invoice PDF downloads were served from browser/HTTP cache (stable URL, no cache headers), so switching template or recording a payment appeared to do nothing — responses now send `Cache-Control: no-store` and the client fetches with `cache: 'no-store'`.

### Added — selectable invoice templates with preview (INV-106)

Merchants can choose from **six** invoice designs (ported from the client design pack) and preview them:

- **Editorial · Corporate · Minimal · Bold · Sidebar · Premium** — genuinely different A4 layouts (serif masthead + amount-due panel; ruled blue table; Swiss whitespace; dark header with a big amount; dark statement rail; warm-paper boutique). All render the same real invoice data; pick per workspace (`business_settings.invoice_template`, default `editorial`).
- **Settings → Invoice templates** — a gallery with **live previews** rendered from sample data + your real branding (logo/address/bank/BPAY), an "In use" marker, a click-to-zoom preview modal, and one-click apply.
- The chosen design drives the **on-screen invoice**, **print-to-PDF**, and the **downloaded/emailed PDF** (see the exact-match renderer above). Loads Newsreader for the serif designs.
- Fixed: business settings (branding/bank details) weren't reaching the invoice document (`businessQ.data?.data` → `businessQ.data`), so logos/bank blocks now actually render.

### Invoicing branding + storefront versions (follow-up to 2026-06-15 feedback)

- **INV-106 (completed) — branded invoices with payment details.** New business-settings fields (Settings → General → "Invoicing & payments"): seller address/phone/email, bank EFT details (account name/BSB/number), BPAY biller code, and an invoice footer note. These now render on both the on-screen invoice (seller block + a "How to pay" EFT/BPAY panel + footer) and the **downloadable PDF**, which also shows per-line SKUs. New `business_settings` columns + `UpdateBusinessSettingsSchema` fields.
- **SF-107 (extended) — per-page version history.** The storefront Overview's version panel now has a page selector, so the live-on-top / WIP-beneath history can be viewed for any page, not just Home.

### Added — storefront payments via Stripe Connect (ADR 0001)

Storefront sales now settle into **the merchant's own Stripe account**, not Elvera's. Previously every store's checkout collected into the platform account — fine for a demo, wrong for multi-merchant. See [ADR 0001](docs/adr/0001-stripe-connect-storefront-payments.md).

- **Connect onboarding**: each workspace links its own Stripe **Express** connected account via Stripe-hosted Account Links — Elvera never stores the merchant's bank details or secret keys. New merchant UI under **Settings → Payments** (connect / continue setup / manage, with live status). API: `GET /v1/payments/connect/status`, `POST /v1/payments/connect/onboard` (admin role).
- **Destination charges**: storefront Checkout sessions are created on the platform account with `transfer_data.destination = acct_…`, so funds route to the merchant; an optional platform commission is taken via `application_fee_amount` (configurable `PLATFORM_FEE_BPS`, default 0). The existing platform webhook pipeline is unchanged.
- **Payment gate**: checkout fails fast with `payments_not_enabled` (no order created, no stock touched) until the store's connected account has `charges_enabled`.
- **Status sync**: the `account.updated` webhook and the status endpoint keep `workspaces.stripe_charges_enabled` (+ details/payouts flags) current.
- The platform `STRIPE_SECRET_KEY` keeps its role for **subscription billing** and now also acts as the Connect _orchestrator_ for storefront charges (not the collector). New `workspaces` columns: `stripe_account_id`, `stripe_charges_enabled`, `stripe_details_submitted`, `stripe_payouts_enabled`, `stripe_connect_onboarded_at`.

Storefront ↔ catalogue connection pass, then the full **section/theme document model** from the design system (Epic 13): the page editor, public store, products, categories and variations now work as one system.

### Changed — production theme layouts (distinct per theme)

Themes no longer read as the same skeleton recoloured. Each of the 22 presets now carries a structural identity that changes real layout, not just colour:

- **Content archetype** (`theme.layoutStyle`: editorial · bold · minimal · soft). The repeating content sections — product grid, testimonials, rich text, newsletter, collection list, multicolumn — render in four genuinely different grammars: editorial (asymmetric, hairline rules, indexed, serif-led), bold (badged cards, ratings, persistent CTAs, stat chips), minimal (1px-divided grids, square, tiny mono labels, abundant whitespace), soft (elevated rounded cards, pill buttons, pastel tints). `classic` is preserved as the default for any store that hasn't adopted a new theme.
- **Hero treatments**: center · left · split · split-rev · minimal — copy-beside-media panels, asymmetric editorial heroes, and quiet type-only heroes, assigned per theme.
- **Header treatments**: classic · centered (logo over a second-row menu) · split (menu left of a centred logo) · minimal (logo + icons, menu behind the toggle).
- **Footer treatments**: columns · minimal · brand (centred brand block + newsletter + slim link row).

Applying a theme seeds its header/footer treatment onto the staged working version (`themeChromeLayout`), so the whole storefront — chrome, hero and content — matches the theme's personality. New schema fields: `theme.layoutStyle`, hero `settings.layout`, header `layout`, footer `layout` (`brand`).

### Added — theme staging on working versions

- **Per-version chrome**: a working version now carries its own `chrome` (theme + announcement + header + footer) in a new `store_page_versions.chrome` column. Applying a theme stages it on a named working version across all pages **without touching the live store** — it only goes live when that version is published. Removes the previous behaviour where selecting a theme mutated the live settings (and other in-flight working versions) immediately.
- **Zoom-out focus mode**: a toolbar toggle hides the Layers and Inspector side panels so the canvas fills the width and the whole page reads cleanly while staying editable. "Live preview" opens the published page in a new tab as before.

### Added — storefront customer accounts

Shoppers can now create an account, sign in, and view their order history on the live store (previously the account page was a "launching soon" stub).

- **API**: tenant-scoped customer auth under `/public/stores/:slug/auth/*` (`register`, `login`, `logout`, `me`, `orders`). Passwords hashed with Argon2id; the session is a signed, HTTP-only, workspace-bound cookie (a cookie minted for one store can't authenticate against another). Registering with an email that already exists as a CRM row (from a past order or newsletter signup) **claims** that row, preserving its order history. New `customers.password_hash / email_verified_at / last_login_at` columns.
- **Web**: working sign-in / create-account forms on `/store/:slug/account` (zod-validated, themed), a signed-in dashboard with profile + order history, and a header that shows the shopper's first name instead of "Sign in" once authenticated.

### Fixed — public store cache invalidation

- **Published pages now surface immediately.** Every storefront mutation — page create/update/delete, per-block edits, version publish, and store-settings saves — now busts the brief public read cache (`public:store:slug:*` and `public:ws:*`). Previously only `publishVersion` did, so editing the live version of a category or custom page left the public store serving the stale cached copy until the 60s TTL lapsed (the reported "category/other published pages not showing").

### Added — production storefront polish

Brought the section renderer up to the production design system (Elvera_StoreFront_New/store) so themes look retail-grade, not generic:

- **Eyebrow + serif section headers**: every heading section (product grid, collections, multicolumn, testimonials, gallery, FAQ, newsletter) now renders an optional mono uppercase eyebrow label above a tight serif heading, left- or centre-aligned, with an optional right-side action (e.g. a "View all →" link on category-sourced grids). New `eyebrow` / `align` controls in the inspector; sensible defaults seeded for new sections and theme starters.
- **Production product cards**: hover image-zoom, Sale / New / Sold-out pills, a slide-up quick-add button (adds simple products to the cart instantly, sends variant products to the detail page), title that warms to the scheme accent on hover, sale strike-through pricing, and a taller grid row-gap for breathing room.
- **Bento collection grid**: the first category card spans 2×2 for an editorial layout (toggle to a uniform grid), with a gradient scrim, serif title and a hover reveal arrow.
- **Review-card testimonials**: amber star rating, bordered card with shadow, and an avatar-initial author row.
- **Pill newsletter**: rounded-full email input + accent button, eyebrow label.
- Quick-add wired through the public store so cards on home/section pages add straight to the cart drawer.

### Added — section & theme document model

- **Theme engine** on `store_settings.theme`: heading/body font pair, four colour schemes (s1–s4), button style + radius, card radius, section spacing, shadow and content-width tokens. Six full presets (Aperture, Vertex, Mono, Terra, Lumen, Bloom). Google fonts load at runtime.
- **Document chrome**: editable announcement bar (rotating messages), header (menu, sticky, search/cart toggles) and footer (link columns / minimal) stored on settings, rendered identically in the editor and on every public page — system pages included.
- **19 section types** with nested blocks (heading/text/button/quote/logo/slide/FAQ/fields/…): hero, slideshow, image banner, video embed, gallery, image+text, countdown, marquee, rich text, multicolumn, collection list, product grid, featured product, hotspot image, testimonials, logo list, newsletter, FAQ, contact form. Commerce sections pull live catalogue data.
- **Editor rebuilt** in the design's three-panel layout: Layers (announcement/header/sections/footer/theme) · WYSIWYG canvas with hover toolbar, insert-between and drag-reorder · per-selection inspector (content + blocks + scheme/padding design, full theme token editor). Undo/redo (⌘Z/⇧⌘Z). Grouped add-section picker. Draft/publish versioning preserved.
- **Engagement sections are real**: newsletter signups create tagged Customers (`POST /v1/public/stores/:slug/newsletter`); contact-form messages log an inbound note on the customer timeline (`…/contact`). Both public, rate-limited, idempotent by email.
- **Legacy pages auto-upgrade**: documents saved by the old flat-block editor convert losslessly to sections on read (`normalizeDocument`), persist as sections on next save. Old API block endpoints remain valid.
- `store_asset` upload purpose — section images upload straight from the inspector via presigned S3.
- **Full-screen editing**: the page editor now opens in its own browser tab at `/storefront/editor/:pageId` with no sidebar/topbar — the Storefront section stays open for navigation while several pages are edited side by side. Popup-blocked opens fall back to same-tab navigation; closing the editor closes its tab.
- **Theme store** (replaces the simple preset grid): all **22 design-system themes** ported as complete storefronts — token sets, announcement bars, and curated home-page compositions. Current-theme banner, category chips (Minimal/Bold/Editorial/Luxe/…), search + featured/A–Z sort, real scaled-down live previews fed by the workspace's actual products, and a full-screen preview modal with a desktop/mobile toggle. "Use theme" applies the tokens and seeds a hidden "<Theme> starter" working version on Home — the live site is untouched until that draft is published.
- **Media library** (new Storefront → Library tab): upload once, reuse everywhere. Drag-and-drop multi-upload, search, rename, copy-URL, lightbox detail, delete; backed by a new `media_assets` table (`/v1/media` CRUD, workspace-isolated). Every editor image field gains a "choose from library" picker, and inspector uploads are recorded to the library automatically.
- **Rich storefront footer**: brand block with logo/tagline + contact details (address/phone/email with icons, from store settings), social profile icons (Facebook/Instagram/YouTube/X/LinkedIn), up to three link columns, a working newsletter sign-up box, and an accent bottom bar with copyright, payment badges, "Powered by Elvera" and a back-to-top button. All toggleable per element in the footer inspector (plus a footer colour-scheme picker). Theme previews now render fully dressed — sample contact details, socials and footer columns — so merchants see the complete storefront, and "Use theme" seeds a starter footer when none is configured yet.
- **Responsive storefront**: section grids, two-pane sections, header nav and footer columns now use CSS container queries — pages render correctly on real phones/tablets, AND the editor's Desktop/Tablet/Mobile preview and the theme gallery's scaled previews show true breakpoint behaviour (they respond to rendered width, not browser viewport).
- Tests: schema validation for all section types + presets, legacy conversion, editor→API→public round-trip with server-minted ids, newsletter/contact integration (`apps/api/test/store-document.test.js`).

### Added

- Product variations on the public store: the product page shows size/colour options with per-variation pricing and availability; cart lines carry the variation; checkout prices, stocks and snapshots the variation (`order_items.variation_id` / `variation_name`).
- Product-grid block can now source from a **category** (All / Category / Hand-picked) in the editor; the storefront renders the matching products automatically.
- Category card images: upload per category in Manage categories; rendered on category blocks in the editor preview and the public store (`categories.image_url`, new `category_image` upload purpose).
- Editor pages for Product / Category / Cart / Checkout now render on the live store: their blocks appear around the built-in content (banner above the category grid, FAQ under the product detail, trust badges under checkout). The editor preview shows a "Built-in" mock section so block placement is WYSIWYG.
- Slide-in cart drawer with free-shipping progress bar (uses `free_shipping_threshold`), product search overlay (public `?q=` search), quantity stepper + related products ("More in <category>") on the product page, and sort control on category pages.
- Sale prices and Sold-out badges on product tiles in storefront blocks; sale-aware price display on the featured-product block.
- Integration tests for variation pricing/stock at checkout, public visibility gating, and variation-aware discount validation (`apps/api/test/checkout-variations.test.js`).

### Fixed

- Editor hardening pass (adversarial review): storefront image uploads no longer centre-cropped to 512px squares (aspect-preserving 1600px for store/category/product images); "Save draft" no longer unpublishes a live page and "Publish & go live" carries chrome/title edits along; custom pages reachable at pretty `/store/:slug/:pageSlug` URLs; inspector ranges aligned with schemas (hero/banner heights, empty hotspots, empty menu links, legacy grid counts, relative image paths); live-version cache invalidated on save (no more silent reverts when switching versions); edits made before the versions query resolves are preserved; selection survives server id-minting; undo history no longer double-records under StrictMode; mobile visitors get a hamburger menu; countdown sections hide the timer for visitors until a deadline is set; unknown category slugs 404 instead of listing the whole catalogue; chrome inspectors hidden on system pages where the canvas can't show them; singleton page types hidden from the create-page picker once they exist; countdown deadlines survive re-editing; media library records the uploaded file's real key and dimensions.
- **Store-page CRUD 500'd on schema drift**: an uncommitted "storefront redesign" migration (`20260604000010`, file lost) had renamed `store_pages.blocks` → `sections` and added orphan theme columns on some databases. New defensive migration `20260611000020` restores `blocks` (resetting unconvertible section data to empty), drops the stranded columns, and no-ops on clean databases.
- Theme presets replaced with the six design-system themes (Aperture, Vertex, Mono, Terra, Lumen, Bloom) with palette previews; the chosen Google font now actually loads on the public store and in theme previews.
- Hero block `cta_url` rejected an empty value (its own default), 422-ing page creation when a hero had no CTA link.
- **Public storefront was broken at runtime**: product listing, product detail, discount validation and checkout queried the `products.is_active` column that was dropped in migration `20260520000020`, so every request 500'd. Queries now use `visible_website`.
- `OrderItem.bulkCreate` inserted NULL ids (the ULID `beforeCreate` hook doesn't fire on bulk insert) — checkout could never create order items.
- POS-/wholesale-only products (`visible_website=false`) no longer leak onto the public store list, detail, or checkout.
- Webhook stock release now returns stock to the variation's own pool when that's where checkout deducted it.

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

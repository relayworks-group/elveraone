/**
 * Permission table — maps route patterns to required roles.
 *
 * workspace_role: minimum workspace role needed (null = no workspace context required)
 * platform_role:  required platform role (null = any authenticated user)
 * description:    human-readable label (for docs/debugging)
 *
 * Routes not in this table default to: authenticated + workspace member (viewer).
 */
export const PERMISSIONS = {
  // ─── Auth (no workspace context) ───
  'GET /auth/me': { workspace_role: null, platform_role: null },
  'PATCH /auth/me': { workspace_role: null, platform_role: null },
  'POST /auth/change-password': { workspace_role: null, platform_role: null },
  'GET /auth/sessions': { workspace_role: null, platform_role: null },
  'DELETE /auth/sessions/:id': { workspace_role: null, platform_role: null },
  'GET /auth/notification-preferences': { workspace_role: null, platform_role: null },
  'PUT /auth/notification-preferences': { workspace_role: null, platform_role: null },
  'POST /auth/register': { workspace_role: null, platform_role: null, public: true },
  'POST /auth/login': { workspace_role: null, platform_role: null, public: true },
  'POST /auth/refresh': { workspace_role: null, platform_role: null, public: true },
  'POST /auth/logout': { workspace_role: null, platform_role: null },
  'GET /auth/verify-email': { workspace_role: null, platform_role: null, public: true },
  'POST /auth/resend-verification': { workspace_role: null, platform_role: null, public: true },
  'POST /auth/forgot-password': { workspace_role: null, platform_role: null, public: true },
  'POST /auth/reset-password': { workspace_role: null, platform_role: null, public: true },
  'POST /auth/mfa/login': { workspace_role: null, platform_role: null, public: true },
  'POST /auth/mfa/setup': { workspace_role: null, platform_role: null },
  'POST /auth/mfa/verify': { workspace_role: null, platform_role: null },
  'POST /auth/mfa/disable': { workspace_role: null, platform_role: null },

  // ─── Workspaces (user-scoped, no workspace context) ───
  'POST /workspaces': { workspace_role: null, platform_role: null },
  'GET /workspaces': { workspace_role: null, platform_role: null },
  'POST /workspaces/:id/switch': { workspace_role: null, platform_role: null },
  'POST /workspaces/invites/accept': { workspace_role: null, platform_role: null },

  // ─── Workspace members (workspace context required) ───
  'GET /workspaces/members': { workspace_role: 'viewer' },
  'POST /workspaces/members/invite': { workspace_role: 'admin' },
  'PATCH /workspaces/members/:id/role': { workspace_role: 'admin' },
  'DELETE /workspaces/members/:id': { workspace_role: 'admin' },
  'GET /workspaces/invites': { workspace_role: 'admin' },

  // ─── Business settings ───
  'GET /workspaces/business-settings': { workspace_role: 'viewer' },
  'PATCH /workspaces/business-settings': { workspace_role: 'owner' },
  'PATCH /workspaces/current': { workspace_role: 'admin' },

  // ─── Uploads / Files ───
  'POST /uploads/presign': { workspace_role: 'viewer' },
  'POST /files/presign': { workspace_role: 'viewer' },

  // ─── Products ───
  'GET /products': { workspace_role: 'viewer' },
  'POST /products': { workspace_role: 'member' },
  'GET /products/:id': { workspace_role: 'viewer' },
  'PATCH /products/:id': { workspace_role: 'member' },
  'DELETE /products/:id': { workspace_role: 'admin' },

  // ─── Categories ───
  'GET /categories': { workspace_role: 'viewer' },
  'POST /categories': { workspace_role: 'member' },
  'PATCH /categories/:id': { workspace_role: 'member' },
  'DELETE /categories/:id': { workspace_role: 'admin' },

  // ─── Discount codes ───
  'GET /discount-codes': { workspace_role: 'viewer' },
  'POST /discount-codes': { workspace_role: 'member' },
  'GET /discount-codes/:id': { workspace_role: 'viewer' },
  'PATCH /discount-codes/:id': { workspace_role: 'member' },
  'DELETE /discount-codes/:id': { workspace_role: 'admin' },

  // ─── Storefront settings (singleton per workspace) ───
  'GET /storefront/settings': { workspace_role: 'viewer' },
  'PATCH /storefront/settings': { workspace_role: 'admin' },

  // ─── Media library ───
  'GET /media': { workspace_role: 'viewer' },
  'POST /media': { workspace_role: 'member' },
  'PATCH /media/:id': { workspace_role: 'member' },
  'DELETE /media/:id': { workspace_role: 'member' },

  // ─── Public storefront reads (unauthenticated, briefly cached) ───
  'GET /public/stores/:slug': { workspace_role: null, platform_role: null, public: true },
  'GET /public/pages/:type': { workspace_role: null, platform_role: null, public: true },
  'GET /public/products': { workspace_role: null, platform_role: null, public: true },
  'GET /public/products/:slug': { workspace_role: null, platform_role: null, public: true },
  'GET /public/categories': { workspace_role: null, platform_role: null, public: true },
  // Validate is unauthenticated + rate-limited; never increments usage.
  'POST /public/stores/:slug/discount-codes/validate': {
    workspace_role: null,
    platform_role: null,
    public: true,
  },
  'POST /public/stores/:slug/auto-discount': {
    workspace_role: null,
    platform_role: null,
    public: true,
  },
  // Checkout-session creation — unauthenticated, rate-limited,
  // idempotent (Idempotency-Key header required by the middleware).
  'POST /public/stores/:slug/checkout-sessions': {
    workspace_role: null,
    platform_role: null,
    public: true,
  },
  // Read-only order projection for the Payment Success page. Gated
  // by the Stripe session_id query param at the service layer; the
  // route itself is public + unauthenticated.
  'GET /public/stores/:slug/orders/:order_id': {
    workspace_role: null,
    platform_role: null,
    public: true,
  },
  // Fallback verify — POST so the session_id stays out of access
  // logs / referrers. Tenant-agnostic (no :slug in the path).
  'POST /public/checkout/verify': {
    workspace_role: null,
    platform_role: null,
    public: true,
  },
  // Public "Pay now" flow for invoice emails — keyed on the unguessable
  // pay_token, no auth.
  'GET /public/invoices/:token': {
    workspace_role: null,
    platform_role: null,
    public: true,
  },
  'POST /public/invoices/:token/pay': {
    workspace_role: null,
    platform_role: null,
    public: true,
  },
  // Marketing unsubscribe — signed token identifies the customer; no auth.
  'GET /public/unsubscribe': { workspace_role: null, platform_role: null, public: true },

  // Storefront engagement — newsletter + contact form. Unauthenticated,
  // rate-limited, upsert-by-email at the service layer.
  'POST /public/stores/:slug/newsletter': {
    workspace_role: null,
    platform_role: null,
    public: true,
  },
  'POST /public/stores/:slug/contact': {
    workspace_role: null,
    platform_role: null,
    public: true,
  },

  // ─── Storefront customer accounts ───
  // The route itself is public; the customer session is a signed cookie
  // verified inside the controller (tenant-scoped), not by this middleware.
  'POST /public/stores/:slug/auth/register': { workspace_role: null, platform_role: null, public: true },
  'POST /public/stores/:slug/auth/login': { workspace_role: null, platform_role: null, public: true },
  'POST /public/stores/:slug/auth/logout': { workspace_role: null, platform_role: null, public: true },
  'GET /public/stores/:slug/auth/me': { workspace_role: null, platform_role: null, public: true },
  'GET /public/stores/:slug/auth/orders': { workspace_role: null, platform_role: null, public: true },

  // ─── Webhooks (signature-verified, unauthenticated) ───
  // Mounted at app.js step 4 BEFORE the authorize middleware — this
  // entry is belt-and-braces: if the mount point ever moves, the
  // route still bypasses auth instead of silently 401'ing Stripe.
  'POST /webhooks/stripe': { workspace_role: null, platform_role: null, public: true },
  'POST /webhooks/twilio/sms': { workspace_role: null, platform_role: null, public: true },

  // ─── Storefront pages (CRUD on pages + on individual blocks) ───
  'GET /storefront/pages': { workspace_role: 'viewer' },
  'POST /storefront/pages': { workspace_role: 'member' },
  'GET /storefront/pages/:id': { workspace_role: 'viewer' },
  'PATCH /storefront/pages/:id': { workspace_role: 'member' },
  'DELETE /storefront/pages/:id': { workspace_role: 'admin' },
  'POST /storefront/pages/:id/blocks': { workspace_role: 'member' },
  'PUT /storefront/pages/:id/blocks/reorder': { workspace_role: 'member' },
  // Block ids are ULIDs, so the authorize middleware normalises this to
  // `/storefront/pages/:id/blocks/:id` under the hood.
  'PATCH /storefront/pages/:id/blocks/:id': { workspace_role: 'member' },
  'DELETE /storefront/pages/:id/blocks/:id': { workspace_role: 'member' },
  'GET /storefront/pages/:id/versions': { workspace_role: 'viewer' },
  'POST /storefront/pages/:id/versions': { workspace_role: 'member' },
  'PATCH /storefront/pages/:id/versions/:id': { workspace_role: 'member' },
  'POST /storefront/pages/:id/versions/:id/publish': { workspace_role: 'member' },
  'DELETE /storefront/pages/:id/versions/:id': { workspace_role: 'member' },

  // ─── Saved / reusable storefront sections ───
  // Explicit entries matter here: routes missing from this table fall back
  // to "authenticated + viewer", which would let a viewer create and
  // delete library entries.
  'GET /storefront/sections': { workspace_role: 'viewer' },
  'POST /storefront/sections': { workspace_role: 'member' },
  'POST /storefront/sections/:id/instantiate': { workspace_role: 'member' },
  'PATCH /storefront/sections/:id': { workspace_role: 'member' },
  'DELETE /storefront/sections/:id': { workspace_role: 'admin' },

  // ─── Inventory ───
  'GET /inventory': { workspace_role: 'viewer' },

  // ─── Product variations (nested under products) ───
  'GET /products/:id/variations': { workspace_role: 'viewer' },
  'POST /products/:id/variations': { workspace_role: 'member' },
  'GET /products/:id/variations/:id': { workspace_role: 'viewer' },
  'PATCH /products/:id/variations/:id': { workspace_role: 'member' },
  'DELETE /products/:id/variations/:id': { workspace_role: 'admin' },

  // ─── Orders ───
  'GET /orders': { workspace_role: 'viewer' },
  'POST /orders': { workspace_role: 'member' },
  'GET /orders/:id': { workspace_role: 'viewer' },
  'PATCH /orders/:id': { workspace_role: 'member' },

  // ─── Invoices ───
  'GET /invoices': { workspace_role: 'viewer' },
  'POST /invoices': { workspace_role: 'member' },
  'GET /invoices/:id': { workspace_role: 'viewer' },
  'PATCH /invoices/:id': { workspace_role: 'member' },
  'DELETE /invoices/:id': { workspace_role: 'admin' },
  // Sending = same authority as editing. Anyone who can PATCH can send.
  'POST /invoices/:id/approve': { workspace_role: 'member' },
  'POST /invoices/:id/send': { workspace_role: 'member' },
  // Mark-paid records a payment + posts a journal — member matches
  // invoice editing authority.
  'POST /invoices/:id/mark-paid': { workspace_role: 'member' },
  // PDF download — viewer-level. Same audience as GET /:id.
  'GET /invoices/:id/pdf': { workspace_role: 'viewer' },

  // ─── Accounts (Chart of Accounts) ───
  'GET /accounts': { workspace_role: 'viewer' },
  'POST /accounts': { workspace_role: 'admin' },
  'GET /accounts/:id': { workspace_role: 'viewer' },
  'PATCH /accounts/:id': { workspace_role: 'admin' },
  // DELETE soft-deletes only — the service refuses if entries exist
  // or the row is a system account, so this can stay admin-tier.
  'DELETE /accounts/:id': { workspace_role: 'admin' },

  // ─── Journals ───
  'GET /journals': { workspace_role: 'viewer' },
  'POST /journals': { workspace_role: 'member' },
  'GET /journals/:id': { workspace_role: 'viewer' },

  // ─── Banking — bank accounts (Jira 6.1) ───
  // Connecting a feed and pointing it at a GL account is configuration, not
  // data entry, so writes are admin-tier — matching /accounts.
  'GET /bank-accounts': { workspace_role: 'viewer' },
  'POST /bank-accounts': { workspace_role: 'admin' },
  'GET /bank-accounts/:id': { workspace_role: 'viewer' },
  'PATCH /bank-accounts/:id': { workspace_role: 'admin' },
  'DELETE /bank-accounts/:id': { workspace_role: 'admin' },

  // ─── Banking — provider connections (Jira 6.3 / 6.4 / 6.6) ───
  // These hold OAuth-equivalent consent for the merchant's real bank account.
  // Admin only, including the reads: the overview exposes institution names and
  // consent expiry, which is not viewer-grade information.
  'GET /banking': { workspace_role: 'viewer' },
  'GET /banking/connections': { workspace_role: 'admin' },
  'POST /banking/basiq/connect-init': { workspace_role: 'admin' },
  'POST /banking/basiq/connect-finalise': { workspace_role: 'admin' },
  'POST /banking/plaid/connect-init': { workspace_role: 'admin' },
  'POST /banking/plaid/connect-finalise': { workspace_role: 'admin' },
  'POST /banking/sync': { workspace_role: 'admin' },
  'DELETE /banking/connections/:id': { workspace_role: 'admin' },

  // ─── Banking — imported transactions (Jira 6.7) ───
  // Read-only feed data; ignoring a line posts nothing, so it's member-tier.
  'GET /imported-transactions': { workspace_role: 'viewer' },
  'GET /imported-transactions/:id': { workspace_role: 'viewer' },
  'PATCH /imported-transactions/:id/ignore': { workspace_role: 'member' },
  'PATCH /imported-transactions/:id/unignore': { workspace_role: 'member' },
  'POST /imported-transactions/bulk-ignore': { workspace_role: 'member' },

  // ─── Reconciliation (Jira 6.8 / 6.9) ───
  // Matching posts a journal — the same authority as recording an expense.
  // Deleting a rule is admin-tier because an auto-apply rule posts unattended.
  'POST /reconciliation/match': { workspace_role: 'member' },
  'POST /reconciliation/unmatch': { workspace_role: 'member' },
  'GET /reconciliation-rules': { workspace_role: 'viewer' },
  'POST /reconciliation-rules': { workspace_role: 'member' },
  'POST /reconciliation-rules/apply': { workspace_role: 'member' },
  'GET /reconciliation-rules/:id': { workspace_role: 'viewer' },
  'PATCH /reconciliation-rules/:id': { workspace_role: 'member' },
  'DELETE /reconciliation-rules/:id': { workspace_role: 'admin' },

  // ─── CRM ───
  'GET /customers': { workspace_role: 'viewer' },
  'POST /customers': { workspace_role: 'member' },
  'GET /customers/:id': { workspace_role: 'viewer' },
  'PATCH /customers/:id': { workspace_role: 'member' },
  'DELETE /customers/:id': { workspace_role: 'admin' },
  // Interactions — viewer can read the timeline; member can log a
  // new touchpoint. Append-only, no PATCH/DELETE.
  'GET /customers/:id/interactions': { workspace_role: 'viewer' },
  'POST /customers/:id/interactions': { workspace_role: 'member' },

  // ─── Customer segments ───
  'GET /customer-segments': { workspace_role: 'viewer' },
  'POST /customer-segments': { workspace_role: 'member' },
  'GET /customer-segments/:id': { workspace_role: 'viewer' },
  'PATCH /customer-segments/:id': { workspace_role: 'member' },
  'DELETE /customer-segments/:id': { workspace_role: 'admin' },
  // Preview is unauthenticated by RBAC but still gated by workspace
  // role — viewer is enough since it's read-only against customer data.
  'POST /customer-segments/preview': { workspace_role: 'viewer' },
  'GET /customer-segments/:id/members': { workspace_role: 'viewer' },
  'POST /customer-segments/:id/members': { workspace_role: 'member' },
  'DELETE /customer-segments/:id/members': { workspace_role: 'member' },

  // ─── Campaigns ───
  'GET /campaigns': { workspace_role: 'viewer' },
  'POST /campaigns': { workspace_role: 'member' },
  'GET /campaigns/:id': { workspace_role: 'viewer' },
  'PATCH /campaigns/:id': { workspace_role: 'member' },
  'DELETE /campaigns/:id': { workspace_role: 'admin' },
  'POST /campaigns/:id/send': { workspace_role: 'member' },

  // ─── One-off SMS (single recipient — customer or ad-hoc number) ───
  'POST /sms/send': { workspace_role: 'member' },

  // ─── POS ───
  'POST /pos/sales': { workspace_role: 'member' },
  'GET /pos/sales': { workspace_role: 'viewer' },
  'GET /pos/sales/:id': { workspace_role: 'viewer' },

  // ─── Expenses ───
  'GET /expenses': { workspace_role: 'viewer' },
  'GET /expenses/:id': { workspace_role: 'viewer' },
  'POST /expenses': { workspace_role: 'member' },
  'PATCH /expenses/:id': { workspace_role: 'member' },
  'DELETE /expenses/:id': { workspace_role: 'admin' },

  // ─── Purchase Orders ───
  'GET /purchase-orders': { workspace_role: 'viewer' },
  'GET /purchase-orders/:id': { workspace_role: 'viewer' },
  'POST /purchase-orders': { workspace_role: 'member' },
  'PATCH /purchase-orders/:id': { workspace_role: 'member' },
  'DELETE /purchase-orders/:id': { workspace_role: 'admin' },
  'POST /purchase-orders/:id/receive': { workspace_role: 'member' },

  // ─── Payroll (sensitive — admin only) ───
  'GET /staff': { workspace_role: 'admin' },
  'GET /staff/:id': { workspace_role: 'admin' },
  'POST /staff': { workspace_role: 'admin' },
  'PATCH /staff/:id': { workspace_role: 'admin' },
  'DELETE /staff/:id': { workspace_role: 'admin' },
  'GET /payruns': { workspace_role: 'admin' },
  'GET /payruns/:id': { workspace_role: 'admin' },
  'POST /payruns': { workspace_role: 'admin' },
  'PATCH /payruns/:id': { workspace_role: 'admin' },
  'POST /payruns/:id/process': { workspace_role: 'admin' },
  'POST /payruns/:id/mark-paid': { workspace_role: 'admin' },
  'POST /payruns/:id/lodge-stp': { workspace_role: 'admin' },
  'GET /super-contributions': { workspace_role: 'admin' },
  'POST /super-contributions': { workspace_role: 'admin' },
  'POST /super-contributions/:id/mark-paid': { workspace_role: 'admin' },

  // ─── Billing ───
  'GET /billing': { workspace_role: 'owner' },
  'POST /billing/subscribe': { workspace_role: 'owner' },

  // ─── AI ───
  'GET /ai/usage': { workspace_role: 'viewer' },
  'POST /ai/storefront-edit': { workspace_role: 'member' },
  'POST /ai/product-copy': { workspace_role: 'member' },

  // ─── Reports ───
  'GET /reports/trial-balance': { workspace_role: 'viewer' },
  'GET /reports/profit-and-loss': { workspace_role: 'viewer' },
  'GET /reports/balance-sheet': { workspace_role: 'viewer' },
  'GET /reports/cash-flow': { workspace_role: 'viewer' },
  'GET /reports/bas': { workspace_role: 'admin' },

  // ─── Storefront payments (Stripe Connect, ADR 0001) ───
  'GET /payments/connect/status': { workspace_role: 'admin' },
  'POST /payments/connect/onboard': { workspace_role: 'admin' },

  // ─── Platform admin ───
  'GET /admin/users': { workspace_role: null, platform_role: 'platform_admin' },
  'GET /admin/workspaces': { workspace_role: null, platform_role: 'platform_admin' },
};

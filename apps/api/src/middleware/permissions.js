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

  // ─── Public storefront reads (unauthenticated, briefly cached) ───
  'GET /public/stores/:slug': { workspace_role: null, platform_role: null, public: true },
  'GET /public/pages/:type': { workspace_role: null, platform_role: null, public: true },
  'GET /public/products': { workspace_role: null, platform_role: null, public: true },
  'GET /public/products/:slug': { workspace_role: null, platform_role: null, public: true },
  'GET /public/categories': { workspace_role: null, platform_role: null, public: true },

  // ─── Public CRM marketing (EPIC 7): unsubscribe + Twilio inbound STOP ───
  'GET /public/unsubscribe': { workspace_role: null, platform_role: null, public: true },
  'POST /public/sms/inbound': { workspace_role: null, platform_role: null, public: true },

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

  // ─── Accounts (Chart of Accounts) ───
  'GET /accounts': { workspace_role: 'viewer' },
  'POST /accounts': { workspace_role: 'admin' },
  'POST /accounts/seed-defaults': { workspace_role: 'admin' },
  'GET /accounts/:id': { workspace_role: 'viewer' },
  'PATCH /accounts/:id': { workspace_role: 'admin' },
  'DELETE /accounts/:id': { workspace_role: 'admin' },

  // ─── Journals ───
  'GET /journals': { workspace_role: 'viewer' },
  'POST /journals': { workspace_role: 'member' },
  'GET /journals/:id': { workspace_role: 'viewer' },

  // ─── Banking ───
  'GET /banking': { workspace_role: 'viewer' },
  'POST /banking/basiq/connect': { workspace_role: 'admin' },
  'POST /banking/plaid/connect': { workspace_role: 'admin' },
  'POST /reconciliation/match': { workspace_role: 'member' },

  // ─── CRM: customers + interactions ───
  'GET /customers': { workspace_role: 'viewer' },
  'POST /customers': { workspace_role: 'member' },
  'GET /customers/:id': { workspace_role: 'viewer' },
  'PATCH /customers/:id': { workspace_role: 'member' },
  'DELETE /customers/:id': { workspace_role: 'admin' },
  'GET /customers/:id/interactions': { workspace_role: 'viewer' },
  'POST /customers/:id/interactions': { workspace_role: 'member' },

  // ─── CRM: customer segments ───
  'GET /customer-segments': { workspace_role: 'viewer' },
  'POST /customer-segments': { workspace_role: 'member' },
  'GET /customer-segments/:id': { workspace_role: 'viewer' },
  'PATCH /customer-segments/:id': { workspace_role: 'member' },
  'DELETE /customer-segments/:id': { workspace_role: 'admin' },
  'GET /customer-segments/:id/preview': { workspace_role: 'viewer' },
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
  'GET /campaigns/:id/sends': { workspace_role: 'viewer' },

  // ─── POS ───
  'POST /pos/sales': { workspace_role: 'member' },

  // ─── Expenses ───
  'GET /expenses': { workspace_role: 'viewer' },
  'POST /expenses': { workspace_role: 'member' },
  'GET /expenses/:id': { workspace_role: 'viewer' },
  'PATCH /expenses/:id': { workspace_role: 'member' },
  'DELETE /expenses/:id': { workspace_role: 'admin' },

  // ─── Purchase Orders ───
  'GET /purchase-orders': { workspace_role: 'viewer' },
  'POST /purchase-orders': { workspace_role: 'member' },
  'GET /purchase-orders/:id': { workspace_role: 'viewer' },
  'PATCH /purchase-orders/:id': { workspace_role: 'member' },
  'POST /purchase-orders/:id/receive': { workspace_role: 'member' },

  // ─── Payroll (EPIC 9) — all admin-only (sensitive staff PII + financial postings) ───
  'GET /payroll/staff': { workspace_role: 'admin' },
  'POST /payroll/staff': { workspace_role: 'admin' },
  'GET /payroll/staff/:id': { workspace_role: 'admin' },
  'PATCH /payroll/staff/:id': { workspace_role: 'admin' },
  'DELETE /payroll/staff/:id': { workspace_role: 'admin' },
  'GET /payroll/payruns': { workspace_role: 'admin' },
  'POST /payroll/payruns': { workspace_role: 'admin' },
  'GET /payroll/payruns/:id': { workspace_role: 'admin' },
  'PATCH /payroll/payruns/:id': { workspace_role: 'admin' },
  'POST /payroll/payruns/:id/process': { workspace_role: 'admin' },
  'POST /payroll/payruns/:id/mark-paid': { workspace_role: 'admin' },
  'DELETE /payroll/payruns/:id': { workspace_role: 'admin' },
  'GET /payroll/super-contributions': { workspace_role: 'admin' },
  'POST /payroll/super-contributions': { workspace_role: 'admin' },
  'POST /payroll/super-contributions/:id/mark-paid': { workspace_role: 'admin' },

  // ─── Billing ───
  'GET /billing': { workspace_role: 'owner' },
  'POST /billing/subscribe': { workspace_role: 'owner' },

  // ─── AI ───
  'POST /ai/storefront-edit': { workspace_role: 'member' },
  'POST /ai/product-copy': { workspace_role: 'member' },

  // ─── Reports ───
  'GET /reports/trial-balance': { workspace_role: 'viewer' },
  'GET /reports/profit-and-loss': { workspace_role: 'viewer' },
  'GET /reports/balance-sheet': { workspace_role: 'viewer' },
  'GET /reports/cash-flow': { workspace_role: 'viewer' },
  'GET /reports/bas': { workspace_role: 'admin' },

  // ─── Platform admin ───
  'GET /admin/users': { workspace_role: null, platform_role: 'platform_admin' },
  'GET /admin/workspaces': { workspace_role: null, platform_role: 'platform_admin' },
};

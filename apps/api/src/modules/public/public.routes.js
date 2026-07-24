import { Router } from 'express';
import {
  DiscountValidateRequestSchema,
  AutoDiscountRequestSchema,
  CreateCheckoutSessionSchema,
  VerifyCheckoutSchema,
  NewsletterSubscribeSchema,
  ContactSubmitSchema,
  CustomerRegisterSchema,
  CustomerLoginSchema,
} from '@elvera/shared';
import { validate } from '../../middleware/validate.js';
import { requireIdempotency } from '../../middleware/idempotency.js';
import {
  publicValidateRateLimiter,
  publicCheckoutRateLimiter,
  authRateLimiter,
} from '../../middleware/rate-limit.js';
import { publicController } from './public.controller.js';
import { customerAuthController } from '../customer-auth/customer-auth.controller.js';

const publicRoutes = Router();

// All routes here are unauthenticated — the permission table marks each
// one `public: true` so the authorize middleware lets them through. Tenant
// is resolved server-side from the URL slug, Host header (custom_domain),
// or X-Storefront-Slug header — never from the request body.

publicRoutes.get('/stores/:slug', publicController.getStore);
publicRoutes.get('/pages/:type', publicController.getPage);
publicRoutes.get('/products', publicController.listProducts);
publicRoutes.get('/products/:slug', publicController.getProduct);
publicRoutes.get('/categories', publicController.listCategories);

// Discount-code validation — unauthenticated, rate-limited, never
// increments usage. Slug in the path resolves the tenant explicitly so
// the route works without Host/X-Storefront-Slug headers (the storefront
// SPA sets them, but third-party callers may not).
publicRoutes.post(
  '/stores/:slug/discount-codes/validate',
  publicValidateRateLimiter,
  validate({ body: DiscountValidateRequestSchema }),
  publicController.validateDiscountCode,
);

// Preview the best automatic (no-code) discount for a cart — lets the
// storefront show it before checkout. Rate-limited like validate.
publicRoutes.post(
  '/stores/:slug/auto-discount',
  publicValidateRateLimiter,
  validate({ body: AutoDiscountRequestSchema }),
  publicController.previewAutoDiscount,
);

// Checkout-session creation — unauthenticated, rate-limited, idempotent.
// The Idempotency-Key header is required (enforced by middleware); a
// replay returns the same Order + same Stripe URL. Server computes
// totals from trusted DB state; client values are ignored.
publicRoutes.post(
  '/stores/:slug/checkout-sessions',
  publicCheckoutRateLimiter,
  validate({ body: CreateCheckoutSessionSchema }),
  requireIdempotency('checkout-session'),
  publicController.createCheckoutSession,
);

// Storefront engagement — newsletter signups + contact-form messages
// land in the workspace's Customers. Rate-limited like discount
// validation; both upsert by email so repeats can't flood the CRM.
publicRoutes.post(
  '/stores/:slug/newsletter',
  publicValidateRateLimiter,
  validate({ body: NewsletterSubscribeSchema }),
  publicController.subscribeNewsletter,
);
publicRoutes.post(
  '/stores/:slug/contact',
  publicValidateRateLimiter,
  validate({ body: ContactSubmitSchema }),
  publicController.submitContact,
);

// Marketing unsubscribe — one-click, unauthenticated, tenant-agnostic. The
// signed token in the query identifies the customer; rate-limited so the link
// can't be brute-forced.
publicRoutes.get('/unsubscribe', publicValidateRateLimiter, publicController.unsubscribe);

// ── Storefront customer accounts ──
// Tenant-scoped shopper auth. Register/login are brute-force-sensitive
// (rate-limited); the session is a signed HTTP-only cookie bound to this
// workspace. me/orders require that cookie.
publicRoutes.post(
  '/stores/:slug/auth/register',
  authRateLimiter,
  validate({ body: CustomerRegisterSchema }),
  customerAuthController.register,
);
publicRoutes.post(
  '/stores/:slug/auth/login',
  authRateLimiter,
  validate({ body: CustomerLoginSchema }),
  customerAuthController.login,
);
publicRoutes.post('/stores/:slug/auth/logout', customerAuthController.logout);
publicRoutes.get('/stores/:slug/auth/me', customerAuthController.me);
publicRoutes.get('/stores/:slug/auth/orders', customerAuthController.listOrders);

// Read-only order projection for the Payment Success page. Polled by
// the post-checkout view while waiting for the webhook to flip status.
// Gated by the `session_id` query string — without a matching Stripe
// session id, the response is 404 (collapsing "not found" and "wrong
// secret" into one indistinguishable answer).
publicRoutes.get('/stores/:slug/orders/:order_id', publicController.getCustomerOrder);

// Fallback for delayed/lost webhooks. Tenant-agnostic — the Stripe
// session_id alone identifies the order. Cross-checks Stripe but is
// strictly read-only. Reuses the checkout-create rate-limiter
// because the cost shape is similar (a Stripe API call per request).
publicRoutes.post(
  '/checkout/verify',
  publicCheckoutRateLimiter,
  validate({ body: VerifyCheckoutSchema }),
  publicController.verifyCheckout,
);

// Public "Pay now" flow for invoice emails. Keyed on the unguessable
// pay_token, so invoices aren't enumerable. The pay route creates a Stripe
// Checkout session (destination charge to the merchant) and is idempotent +
// rate-limited like checkout.
publicRoutes.get('/invoices/:token', publicController.getInvoiceForPay);
publicRoutes.post(
  '/invoices/:token/pay',
  publicCheckoutRateLimiter,
  requireIdempotency('invoice-pay'),
  publicController.payInvoice,
);

export { publicRoutes };

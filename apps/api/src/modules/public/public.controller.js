import { resolveStorefront } from './tenant.js';
import { publicService } from './public.service.js';
import { checkoutService } from '../order/checkout.service.js';
import { invoiceService } from '../invoice/invoice.service.js';

// Cache-Control: public + briefly cacheable. The Redis layer behind the
// service holds the same TTL, so a downstream CDN never sees a different
// answer than what we'd serve on a refresh.
const PUBLIC_CACHE_HEADERS = { 'Cache-Control': 'public, max-age=60, s-maxage=60' };

function setPublicHeaders(res) {
  res.set(PUBLIC_CACHE_HEADERS);
}

export const publicController = {
  // GET /v1/public/stores/:slug — workspace slug resolves the tenant directly.
  async getStore(req, res) {
    const data = await publicService.getStoreBySlug(req.params.slug);
    setPublicHeaders(res);
    res.json({ data });
  },

  // GET /v1/public/pages/:type[?slug=<override-slug>]
  async getPage(req, res) {
    const { workspace_id } = await resolveStorefront(req);
    const page_type = req.params.type;
    const slug = typeof req.query.slug === 'string' ? req.query.slug : '';
    const data = await publicService.getPage(workspace_id, page_type, slug);
    setPublicHeaders(res);
    res.json({ data });
  },

  // GET /v1/public/products
  async listProducts(req, res) {
    const { workspace_id } = await resolveStorefront(req);
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const category_id = typeof req.query.category_id === 'string' ? req.query.category_id : undefined;
    const cursor = typeof req.query.cursor === 'string' ? req.query.cursor : undefined;
    const rawLimit = Number(req.query.limit);
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(1, rawLimit), 60) : 24;

    const result = await publicService.listProducts(workspace_id, { q, category_id, cursor, limit });
    setPublicHeaders(res);
    res.json(result);
  },

  // GET /v1/public/products/:slug
  async getProduct(req, res) {
    const { workspace_id } = await resolveStorefront(req);
    const data = await publicService.getProduct(workspace_id, req.params.slug);
    setPublicHeaders(res);
    res.json({ data });
  },

  // GET /v1/public/categories
  async listCategories(req, res) {
    const { workspace_id } = await resolveStorefront(req);
    const result = await publicService.listCategories(workspace_id);
    setPublicHeaders(res);
    res.json(result);
  },

  // POST /v1/public/stores/:slug/discount-codes/validate
  //
  // Validation always returns 200; the payload distinguishes valid/invalid
  // and carries a typed `reason` on the failure branch. The route is
  // never cached — every call resolves against current DB state.
  async validateDiscountCode(req, res) {
    const { workspace_id } = await resolveStorefront(req, { explicitSlug: req.params.slug });
    const data = await publicService.validateDiscountCode(workspace_id, req.body);
    res.set('Cache-Control', 'no-store');
    res.json({ data });
  },

  // POST /v1/public/stores/:slug/auto-discount — preview the best automatic
  // discount for the current cart (no code).
  async previewAutoDiscount(req, res) {
    const { workspace_id } = await resolveStorefront(req, { explicitSlug: req.params.slug });
    const data = await publicService.previewAutoDiscount(workspace_id, req.body);
    res.set('Cache-Control', 'no-store');
    res.json({ data });
  },

  // POST /v1/public/stores/:slug/checkout-sessions
  //
  // Creates a pending Order, decrements stock atomically, then opens a
  // Stripe Checkout session. The `Idempotency-Key` header is required
  // (enforced by the middleware) so a retried POST returns the same
  // Order + same Stripe URL — both via the Redis cache and via the
  // unique index on the orders table as a backstop.
  async createCheckoutSession(req, res) {
    const { workspace_id, slug } = await resolveStorefront(req, {
      explicitSlug: req.params.slug,
    });
    const idempotencyKey = req.get('idempotency-key');
    const result = await checkoutService.createSession({
      workspace_id,
      slug,
      body: req.body,
      idempotencyKey,
    });
    res.set('Cache-Control', 'no-store');
    res.status(201).json({ data: result });
  },

  // POST /v1/public/stores/:slug/newsletter
  async subscribeNewsletter(req, res) {
    const { workspace_id } = await resolveStorefront(req, { explicitSlug: req.params.slug });
    const data = await publicService.subscribeNewsletter(workspace_id, req.body.email);
    res.set('Cache-Control', 'no-store');
    res.status(201).json({ data });
  },

  // POST /v1/public/stores/:slug/contact
  async submitContact(req, res) {
    const { workspace_id } = await resolveStorefront(req, { explicitSlug: req.params.slug });
    const data = await publicService.submitContact(workspace_id, req.body.fields);
    res.set('Cache-Control', 'no-store');
    res.status(201).json({ data });
  },

  // GET /v1/public/unsubscribe?token=…
  async unsubscribe(req, res) {
    const token = typeof req.query.token === 'string' ? req.query.token : '';
    const data = await publicService.unsubscribe(token);
    res.set('Cache-Control', 'no-store');
    res.json({ data });
  },

  // GET /v1/public/stores/:slug/orders/:order_id?session_id=…
  //
  // Read-only order lookup for the Payment Success page. Requires the
  // Stripe session_id query param to match the order's stored
  // stripe_session_id — that pair is the bearer credential for the
  // receipt view. This endpoint never finalises the order; status
  // mutation is the webhook's job.
  async getCustomerOrder(req, res) {
    const { workspace_id } = await resolveStorefront(req, { explicitSlug: req.params.slug });
    const sessionId = typeof req.query.session_id === 'string' ? req.query.session_id : '';
    const data = await publicService.getCustomerOrder(workspace_id, req.params.order_id, sessionId);
    res.set('Cache-Control', 'no-store');
    res.json({ data });
  },

  // POST /v1/public/checkout/verify
  //
  // Fallback for when the Stripe webhook is delayed/lost. Tenant-
  // agnostic by design (the session_id alone identifies the order).
  // Cross-checks Stripe and returns both views; strictly read-only.
  async verifyCheckout(req, res) {
    const data = await publicService.verifyCheckout(req.body.session_id);
    res.set('Cache-Control', 'no-store');
    res.json({ data });
  },

  // GET /v1/public/invoices/:token — public invoice summary for the pay page.
  async getInvoiceForPay(req, res) {
    const data = await invoiceService.getByPayToken(req.params.token);
    res.set('Cache-Control', 'no-store');
    res.json({ data });
  },

  // POST /v1/public/invoices/:token/pay — create a Stripe Checkout session.
  async payInvoice(req, res) {
    const idempotencyKey = req.get('idempotency-key');
    const data = await invoiceService.createPaySession(req.params.token, idempotencyKey);
    res.set('Cache-Control', 'no-store');
    res.status(201).json({ data });
  },
};

import { resolveStorefront } from './tenant.js';
import { publicService } from './public.service.js';
import { unsubscribeService } from '../campaign/unsubscribe.service.js';
import { ValidationError } from '../../lib/errors.js';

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

  // GET /v1/public/unsubscribe?token=... — one-click marketing opt-out. The
  // signed token carries the customer + workspace + channel; tenant is never
  // taken from the request body.
  async unsubscribe(req, res) {
    const token = typeof req.query.token === 'string' ? req.query.token : '';
    if (!token) throw new ValidationError('Missing unsubscribe token');
    const data = await unsubscribeService.apply(token);
    res.json({ data });
  },

  // POST /v1/public/sms/inbound — Twilio inbound-SMS webhook. Applies STOP /
  // START keywords to matching customers and replies with empty TwiML so
  // Twilio does not auto-respond.
  async smsInbound(req, res) {
    const from = req.body?.From || req.body?.from || '';
    const body = req.body?.Body || req.body?.body || '';
    await unsubscribeService.handleSmsInbound({ from, body });
    res.type('text/xml').send('<Response></Response>');
  },
};

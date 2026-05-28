import { resolveStorefront } from './tenant.js';
import { publicService } from './public.service.js';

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
};

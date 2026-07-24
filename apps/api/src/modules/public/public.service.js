import { Op } from 'sequelize';
import { db } from '../../db/models/index.js';
import { NotFoundError } from '../../lib/errors.js';
import { withCache } from '../../lib/cache.js';

const { Workspace, StoreSettings, StorePage, Product, Category } = db;

// 60 s briefly-cached reads. Long enough to absorb traffic spikes on a
// viral product, short enough that editor saves are visible quickly.
const TTL_SECONDS = 60;

// Strip server-only fields from a StoreSettings row before exposing it to
// the public surface. Stripe publishable key is safe; never return the
// secret key (we never store it here anyway, but be defensive).
function publicSettings(settings) {
  if (!settings) return null;
  const s = settings.toJSON ? settings.toJSON() : settings;
  const payment = s.payment_methods ? { ...s.payment_methods } : null;
  if (payment) {
    delete payment.stripe_secret_key; // defence-in-depth — never persisted
  }
  return {
    store_name: s.store_name,
    store_tagline: s.store_tagline,
    store_logo: s.store_logo,
    store_logo_size: s.store_logo_size,
    custom_domain: s.custom_domain,
    store_address: s.store_address,
    store_phone: s.store_phone,
    store_email: s.store_email,
    abn_acn: s.abn_acn,
    gst_registered: s.gst_registered,
    global_font: s.global_font,
    global_heading_color: s.global_heading_color,
    global_body_color: s.global_body_color,
    payment_methods: payment,
    navigation_links: s.navigation_links,
    footer_text: s.footer_text,
    seo_title: s.seo_title,
    seo_description: s.seo_description,
    og_image_url: s.og_image_url,
    // Public side intentionally omits `integrations` (server-side analytics
    // are injected by the storefront server, not exposed via this API),
    // `alias_domains` (admin-only), and shipping settings (used at checkout
    // time, not on the public page).
  };
}

function publicWorkspace(ws) {
  if (!ws) return null;
  const w = ws.toJSON ? ws.toJSON() : ws;
  return {
    id: w.id,
    slug: w.slug,
    name: w.name,
    logo_url: w.logo_url,
  };
}

function publicProduct(p) {
  if (!p) return null;
  const r = p.toJSON ? p.toJSON() : p;
  return {
    id: r.id,
    name: r.name,
    description: r.description,
    price: r.price,
    sale_price: r.sale_price,
    tax_rate: r.tax_rate,
    category_id: r.category_id,
    image_url: r.image_url,
    images: r.images,
    has_variations: r.has_variations,
    variation_type: r.variation_type,
    // Inventory: never leak cost_price / stock_quantity / low_stock_threshold.
    // We surface only an availability bit so the storefront can show
    // "Out of stock" without revealing exact quantity.
    in_stock: r.track_inventory ? (r.stock_quantity ?? 0) > 0 : true,
  };
}

function publicCategory(c) {
  if (!c) return null;
  const r = c.toJSON ? c.toJSON() : c;
  return { id: r.id, name: r.name, slug: r.slug };
}

function publicPage(page) {
  if (!page) return null;
  const r = page.toJSON ? page.toJSON() : page;
  if (r.is_published === false) return null; // act like it isn't there
  return {
    id: r.id,
    page_type: r.page_type,
    slug: r.slug,
    title: r.title,
    blocks: r.blocks,
  };
}

export const publicService = {
  // GET /v1/public/stores/:slug — store identity by workspace slug
  async getStoreBySlug(slug) {
    return withCache(`public:store:slug:${slug}`, TTL_SECONDS, async () => {
      const ws = await Workspace.findOne({ where: { slug } });
      if (!ws) throw new NotFoundError('Store');
      const settings = await StoreSettings.findOne({ where: { workspace_id: ws.id } });
      return { workspace: publicWorkspace(ws), settings: publicSettings(settings) };
    });
  },

  // GET /v1/public/pages/:type — page lookup. `:type` is page_type; for
  // category overrides or custom pages, an optional `?slug=<slug>` query
  // param identifies the specific page within the type.
  async getPage(workspaceId, page_type, slug = '') {
    return withCache(`public:ws:${workspaceId}:page:${page_type}:${slug}`, TTL_SECONDS, async () => {
      const row = await StorePage.findOne({
        where: { workspace_id: workspaceId, page_type, slug },
      });
      const projected = publicPage(row);
      if (!projected) throw new NotFoundError('Page');
      return projected;
    });
  },

  // GET /v1/public/products
  // Public listing — only active products. Cursor pagination identical
  // shape to the admin endpoint; readers don't need to learn a new format.
  async listProducts(workspaceId, { q, category_id, cursor, limit = 24 }) {
    const cacheKey = `public:ws:${workspaceId}:products:${encodeURIComponent(
      JSON.stringify({ q: q || '', category_id: category_id || '', cursor: cursor || '', limit }),
    )}`;
    return withCache(cacheKey, TTL_SECONDS, async () => {
      // Storefront visibility is the per-channel `visible_website` flag; the old
      // `is_active` column was dropped in the products redesign.
      const where = { workspace_id: workspaceId, visible_website: true };
      const and = [];

      if (category_id) where.category_id = category_id;
      if (q) {
        where[Op.or] = [{ name: { [Op.like]: `%${q}%` } }, { description: { [Op.like]: `%${q}%` } }];
      }
      if (cursor) {
        const [ms, lastId] = decodeCursor(cursor);
        if (ms && lastId) {
          and.push({
            [Op.or]: [
              { created_at: { [Op.lt]: new Date(ms) } },
              { [Op.and]: [{ created_at: new Date(ms) }, { id: { [Op.lt]: lastId } }] },
            ],
          });
        }
      }
      if (and.length) where[Op.and] = and;

      const rows = await Product.findAll({
        where,
        order: [
          ['created_at', 'DESC'],
          ['id', 'DESC'],
        ],
        limit: limit + 1,
      });
      const hasMore = rows.length > limit;
      const sliced = hasMore ? rows.slice(0, limit) : rows;
      return {
        data: sliced.map(publicProduct),
        next_cursor: hasMore ? encodeCursor(sliced[sliced.length - 1]) : null,
      };
    });
  },

  // GET /v1/public/products/:slug
  // No product-slug column yet — we accept either a ULID id or a future
  // slug. For now id-only lookup; once we add a products.slug column the
  // OR-branch below picks it up automatically.
  async getProduct(workspaceId, slugOrId) {
    return withCache(`public:ws:${workspaceId}:product:${slugOrId}`, TTL_SECONDS, async () => {
      const row = await Product.findOne({
        where: { workspace_id: workspaceId, visible_website: true, id: slugOrId },
      });
      if (!row) throw new NotFoundError('Product');
      return publicProduct(row);
    });
  },

  // GET /v1/public/categories
  async listCategories(workspaceId) {
    return withCache(`public:ws:${workspaceId}:categories`, TTL_SECONDS, async () => {
      const rows = await Category.findAll({
        where: { workspace_id: workspaceId },
        order: [['name', 'ASC']],
      });
      return { data: rows.map(publicCategory) };
    });
  },
};

function decodeCursor(cursor) {
  try {
    const decoded = Buffer.from(cursor, 'base64url').toString('utf8');
    const [ms, id] = decoded.split('_');
    if (!ms || !id) return [null, null];
    return [Number(ms), id];
  } catch {
    return [null, null];
  }
}

function encodeCursor(row) {
  if (!row) return null;
  const ms = new Date(row.created_at).getTime();
  return Buffer.from(`${ms}_${row.id}`, 'utf8').toString('base64url');
}

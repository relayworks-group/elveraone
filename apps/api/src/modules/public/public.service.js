import { Op } from 'sequelize';
import {
  applyDiscountToLines,
  isCustomerEligibleForDiscount,
  isProductEligibleForDiscount,
} from '@elvera/shared';
import { db } from '../../db/models/index.js';
import { NotFoundError, ValidationError } from '../../lib/errors.js';
import { verifyUnsubscribeToken } from '../../lib/unsubscribe-token.js';
import { withCache } from '../../lib/cache.js';
import { getStripe, isStripeConfigured } from '../../integrations/stripe/index.js';
import { logger } from '../../lib/logger.js';

const {
  Workspace,
  StoreSettings,
  StorePage,
  Product,
  ProductVariation,
  Category,
  DiscountCode,
  Order,
  OrderItem,
  Customer,
  CustomerInteraction,
} = db;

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
    // Safe to expose — powers the cart's "you're $X away from free
    // shipping" nudge. The server still computes actual shipping.
    free_shipping_threshold: s.free_shipping_threshold,
    guest_checkout_enabled: s.guest_checkout_enabled,
    seo_title: s.seo_title,
    seo_description: s.seo_description,
    og_image_url: s.og_image_url,
    // Storefront document chrome — the public renderer needs all of it.
    theme: s.theme,
    announcement: s.announcement,
    storefront_header: s.storefront_header,
    storefront_footer: s.storefront_footer,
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
    sale_price: Number(r.sale_price) > 0 ? r.sale_price : null,
    tax_rate: r.tax_rate,
    category_id: r.category_id,
    // Needed by tag-bound product_grid sections (EPIC 13.14). Tags are
    // merchandising labels the merchant already publishes on the product,
    // so exposing them adds no new information to the public surface.
    tags: Array.isArray(r.tags) ? r.tags : [],
    image_url: r.image_url,
    images: r.images,
    created_at: r.created_at ?? r.createdAt,
    has_variations: r.has_variations,
    variation_type: r.variation_type,
    in_stock: r.track_inventory ? (r.stock_quantity ?? 0) > 0 : true,
  };
}

// Variation projection for the product detail page. Same inventory rule
// as the product: availability bit only, never the quantity. A NULL
// stock_quantity means "not tracked per-variation" → fall back to the
// parent product's availability.
function publicVariation(v, parentInStock) {
  const r = v.toJSON ? v.toJSON() : v;
  return {
    id: r.id,
    name: r.name,
    size: r.size,
    color: r.color,
    price: r.price,
    sale_price: Number(r.sale_price) > 0 ? r.sale_price : null,
    image_url: r.image_url,
    in_stock: r.stock_quantity == null ? parentInStock : Number(r.stock_quantity) > 0,
  };
}

function publicCategory(c) {
  if (!c) return null;
  const r = c.toJSON ? c.toJSON() : c;
  return { id: r.id, name: r.name, slug: r.slug, image_url: r.image_url };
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
    // Per-page SEO overrides (EPIC 13.10). NULL here means "no override" —
    // the storefront falls back to the store-wide values it already has
    // from GET /public/stores/:slug, so the fallback needs no extra round
    // trip and stays in one place on the client.
    seo_title: r.seo_title || null,
    seo_description: r.seo_description || null,
    og_image_url: r.og_image_url || null,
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
      // visible_website gates the public surface — a product can be live
      // at POS or wholesale while hidden from the online store. (The legacy
      // products.is_active column was dropped in 20260520000020; the
      // per-channel flags replaced it.)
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
      const projected = publicProduct(row);
      // Size/colour options for the detail page. Empty array when the
      // product has none — the PDP renders a plain add-to-cart.
      if (row.has_variations) {
        const variations = await ProductVariation.findAll({
          where: { workspace_id: workspaceId, product_id: row.id, is_active: true },
          order: [['created_at', 'ASC']],
        });
        projected.variations = variations.map((v) => publicVariation(v, projected.in_stock));
        // A variation product is buyable as long as at least one
        // variation is in stock, even if base stock is 0.
        if (projected.variations.length > 0) {
          projected.in_stock = projected.variations.some((v) => v.in_stock);
        }
      } else {
        projected.variations = [];
      }
      return projected;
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

  // POST /v1/public/stores/:slug/discount-codes/validate
  //
  // Pre-flight validator for the checkout box. Returns { valid: true, ... }
  // with the computed discount amount, or { valid: false, reason: <typed> }
  // when the code can't apply. Always responds 200 — the reason is the
  // payload, not an HTTP error code, so the storefront can render a
  // specific message without parsing status codes.
  //
  // What this does NOT do:
  //   - Increment `times_used`. That happens in the checkout webhook path
  //     where the order is finalised (EPIC 4) — so a customer hitting this
  //     repeatedly doesn't exhaust the limit.
  //   - Enforce the per-customer cap. That requires a `discount_redemptions`
  //     table we haven't shipped yet. Once it lands, the same helper
  //     (`isCustomerWithinPerCustomerLimit`) plugs in here.
  //   - Resolve combinability with another code. Single-code validation
  //     only; combining is a checkout-time concern.
  //
  // Code lookup is case-insensitive — `code` is uppercased before the DB
  // query, matching the editor's normalisation on save.
  async validateDiscountCode(workspaceId, { code, lines, customer_email, channel }) {
    const normalisedCode = String(code || '').toUpperCase();
    const discount = await DiscountCode.findOne({
      where: { workspace_id: workspaceId, code: normalisedCode },
    });
    if (!discount) return { valid: false, reason: 'not_found' };

    if (!discount.is_active) return { valid: false, reason: 'inactive' };

    const now = new Date();
    if (discount.start_date && new Date(discount.start_date) > now) {
      return { valid: false, reason: 'not_started' };
    }
    if (discount.expiry_date) {
      // DATEONLY stores midnight UTC; the expiry day itself should still
      // count as valid, so compare against end-of-day.
      const expiry = new Date(discount.expiry_date);
      expiry.setUTCHours(23, 59, 59, 999);
      if (expiry < now) return { valid: false, reason: 'expired' };
    }

    if (discount.usage_limit != null && Number(discount.times_used) >= Number(discount.usage_limit)) {
      return { valid: false, reason: 'exhausted' };
    }

    if (discount.channels && discount.channels[channel] === false) {
      return { valid: false, reason: 'channel_not_allowed' };
    }

    if (!isCustomerEligibleForDiscount(customer_email, discount)) {
      return { valid: false, reason: 'customer_not_eligible' };
    }

    // Resolve products in a single query — only active products in this
    // workspace count. Out-of-catalogue ids in the request are dropped
    // silently (they don't contribute to eligible_subtotal anyway).
    const productIds = lines.map((l) => l.product_id);
    const products = await Product.findAll({
      where: { workspace_id: workspaceId, visible_website: true, id: { [Op.in]: productIds } },
    });
    const productById = new Map(products.map((p) => [p.id, p]));

    // Variation lines price from the variation row — keeps the previewed
    // discount identical to what checkout will compute.
    const variationIds = lines.map((l) => l.variation_id).filter(Boolean);
    const variations = variationIds.length
      ? await ProductVariation.findAll({
          where: { workspace_id: workspaceId, is_active: true, id: { [Op.in]: variationIds } },
        })
      : [];
    const variationById = new Map(variations.map((v) => [v.id, v]));

    const resolvedLines = lines
      .map((l) => {
        const p = productById.get(l.product_id);
        if (!p) return null;
        const v = l.variation_id ? variationById.get(l.variation_id) : null;
        if (l.variation_id && (!v || v.product_id !== p.id)) return null;
        const priced = v || p;
        const regular = Number(priced.price) || 0;
        const sale = priced.sale_price != null ? Number(priced.sale_price) : null;
        const unit_price = sale != null && sale > 0 && sale < regular ? sale : regular;
        return {
          product: {
            id: p.id,
            category_id: p.category_id,
            tags: p.tags || [],
          },
          qty: Number(l.qty) || 0,
          unit_price,
        };
      })
      .filter(Boolean);

    const cart_subtotal = resolvedLines.reduce((s, ln) => s + ln.unit_price * ln.qty, 0);

    if (Number(discount.minimum_order || 0) > 0 && cart_subtotal < Number(discount.minimum_order)) {
      return { valid: false, reason: 'minimum_not_met' };
    }

    const eligibleCount = resolvedLines.filter((ln) =>
      isProductEligibleForDiscount(ln.product, discount),
    ).length;
    // For percentage/fixed discounts, zero eligible lines means a zero
    // amount — surface that as a reason rather than a silent $0 discount.
    // free_gift doesn't reduce the subtotal so it's fine with no eligible
    // lines; free_shipping is also independent of line eligibility.
    if (eligibleCount === 0 && (discount.type === 'percentage' || discount.type === 'fixed')) {
      return { valid: false, reason: 'no_eligible_lines' };
    }

    const { eligible_subtotal, discount_amount, gift_lines } = applyDiscountToLines(
      discount.toJSON(),
      resolvedLines,
    );

    return {
      valid: true,
      discount: {
        id: discount.id,
        code: discount.code,
        type: discount.type,
        value: Number(discount.value),
        name: discount.name || null,
      },
      eligible_subtotal: round2(eligible_subtotal),
      discount_amount: round2(discount_amount),
      gift_lines,
    };
  },

  // POST /v1/public/stores/:slug/auto-discount
  //
  // Preview the best automatic (no-code) discount for the current cart, so the
  // storefront can show it before checkout. Mirrors the checkout-service auto
  // evaluation; the actual application is still re-computed server-side at
  // checkout from trusted state.
  async previewAutoDiscount(workspaceId, { lines, customer_email, channel = 'storefront' }) {
    const productIds = (lines || []).map((l) => l.product_id);
    if (productIds.length === 0) return { discount: null };

    const products = await Product.findAll({
      where: { workspace_id: workspaceId, visible_website: true, id: { [Op.in]: productIds } },
    });
    const productById = new Map(products.map((p) => [p.id, p]));
    const variationIds = (lines || []).map((l) => l.variation_id).filter(Boolean);
    const variations = variationIds.length
      ? await ProductVariation.findAll({
          where: { workspace_id: workspaceId, is_active: true, id: { [Op.in]: variationIds } },
        })
      : [];
    const variationById = new Map(variations.map((v) => [v.id, v]));

    const resolvedLines = (lines || [])
      .map((l) => {
        const p = productById.get(l.product_id);
        if (!p) return null;
        const v = l.variation_id ? variationById.get(l.variation_id) : null;
        if (l.variation_id && (!v || v.product_id !== p.id)) return null;
        const priced = v || p;
        const regular = Number(priced.price) || 0;
        const sale = priced.sale_price != null ? Number(priced.sale_price) : null;
        const unit_price = sale != null && sale > 0 && sale < regular ? sale : regular;
        return {
          product: { id: p.id, category_id: p.category_id, tags: p.tags || [] },
          qty: Number(l.qty) || 0,
          unit_price,
        };
      })
      .filter(Boolean);
    if (resolvedLines.length === 0) return { discount: null };

    const cartSubtotal = resolvedLines.reduce((s, ln) => s + ln.unit_price * ln.qty, 0);
    const autos = await DiscountCode.findAll({
      where: { workspace_id: workspaceId, trigger: 'automatic', is_active: true },
    });
    const now = new Date();
    let best = null;
    for (const d of autos) {
      if (d.start_date && new Date(d.start_date) > now) continue;
      if (d.expiry_date) {
        const e = new Date(d.expiry_date);
        e.setUTCHours(23, 59, 59, 999);
        if (e < now) continue;
      }
      if (d.usage_limit != null && Number(d.times_used) >= Number(d.usage_limit)) continue;
      if (d.channels && d.channels[channel] === false) continue;
      if (!isCustomerEligibleForDiscount(customer_email, d)) continue;
      if (Number(d.minimum_order || 0) > 0 && cartSubtotal < Number(d.minimum_order)) continue;
      if (
        (d.type === 'percentage' || d.type === 'fixed') &&
        !resolvedLines.some((ln) => isProductEligibleForDiscount(ln.product, d))
      ) {
        continue;
      }
      const applied = applyDiscountToLines(d.toJSON(), resolvedLines);
      const benefit = applied.discount_amount + applied.gift_lines.length;
      if (benefit > 0 && (!best || benefit > best.benefit)) {
        best = {
          benefit,
          discount: {
            code: d.code,
            name: d.name || null,
            type: d.type,
            value: Number(d.value) || 0,
            discount_amount: round2(applied.discount_amount),
            gift_lines: applied.gift_lines,
          },
        };
      }
    }
    return { discount: best?.discount || null };
  },

  // POST /v1/public/stores/:slug/newsletter
  //
  // Upsert-by-email into the workspace's Customers with a `newsletter`
  // tag. Idempotent: re-subscribing the same address is a no-op, so the
  // rate-limited endpoint can't be used to spam the CRM with duplicates.
  async subscribeNewsletter(workspaceId, email) {
    const normalised = String(email).trim().toLowerCase();
    const existing = await Customer.findOne({
      where: { workspace_id: workspaceId, email: normalised },
    });
    if (existing) {
      const tags = Array.isArray(existing.tags) ? existing.tags : [];
      if (!tags.includes('newsletter')) {
        await existing.update({ tags: [...tags, 'newsletter'] });
      }
      return { subscribed: true };
    }
    await Customer.create({
      workspace_id: workspaceId,
      name: normalised.split('@')[0],
      email: normalised,
      source: 'website',
      tags: ['newsletter'],
    });
    return { subscribed: true };
  },

  // GET /v1/public/unsubscribe?token=...
  //
  // One-click marketing unsubscribe from an email/SMS footer link. The signed
  // token carries the workspace + customer, so this is tenant-agnostic and
  // needs no auth. Idempotent — a second click just reports "already".
  async unsubscribe(token) {
    const parsed = verifyUnsubscribeToken(token);
    if (!parsed) throw new ValidationError('This unsubscribe link is invalid or has expired');
    const customer = await Customer.findOne({
      where: { id: parsed.customerId, workspace_id: parsed.workspaceId },
    });
    if (!customer) throw new NotFoundError('Customer');
    const already = !!customer.unsubscribed_at;
    if (!already) await customer.update({ unsubscribed_at: new Date() });
    return { ok: true, email: customer.email, already };
  },

  // POST /v1/public/stores/:slug/contact
  //
  // Contact-form submission → upsert the customer by email (when the
  // form captured one) + log an inbound note interaction with the full
  // field payload, so the message shows up on the customer timeline.
  async submitContact(workspaceId, fields) {
    const entries = Object.entries(fields || {});
    const emailEntry = entries.find(([k, v]) => /e-?mail/i.test(k) && /\S+@\S+\.\S+/.test(v));
    const nameEntry = entries.find(([k]) => /name/i.test(k));
    const email = emailEntry ? emailEntry[1].trim().toLowerCase() : null;

    let customer = null;
    if (email) {
      customer = await Customer.findOne({ where: { workspace_id: workspaceId, email } });
      if (!customer) {
        customer = await Customer.create({
          workspace_id: workspaceId,
          name: (nameEntry && nameEntry[1]) || email.split('@')[0],
          email,
          source: 'website',
          tags: ['contact-form'],
        });
      }
    }

    if (customer) {
      const body = entries.map(([k, v]) => `${k}: ${v}`).join('\n');
      await CustomerInteraction.create({
        workspace_id: workspaceId,
        customer_id: customer.id,
        type: 'note',
        direction: 'inbound',
        subject: 'Storefront contact form',
        body,
        channel_metadata: { source: 'storefront_contact_form' },
        // NOT NULL validation runs before the model's beforeCreate default.
        occurred_at: new Date(),
      });
    }
    // Always 201 — we never reveal whether an email matched an existing
    // customer record.
    return { received: true };
  },

  // POST /v1/public/checkout/verify
  //
  // Fallback when the Stripe webhook is delayed or lost. Customer
  // (or a support agent) has only the Stripe session_id and wants
  // to know whether the order is paid.
  //
  // Two sources are reported side-by-side so a human can tell apart:
  //   - "still in flight"         (local=pending, stripe=unpaid)
  //   - "Stripe paid, webhook
  //      hasn't run yet"          (local=pending, stripe=paid)
  //   - "all good"                (local=paid,    stripe=paid)
  //   - "stripe session expired"  (local=pending, stripe=expired)
  //
  // Strictly read-only:
  //   - Never updates `orders.status`, even when Stripe says paid and
  //     we say pending. The webhook is the source of truth; we wait
  //     for it (or run the reconcile job — separate ticket).
  //   - Doesn't touch stock, doesn't increment discount usage, doesn't
  //     post journals, doesn't send the order-confirmation email.
  //
  // Auth: the session_id is the bearer credential — it's high-entropy
  // (~70 chars, Stripe-issued) and only the customer + Stripe have it.
  // We don't require slug / order_id / tenant — anyone with a valid
  // session_id can verify it. Same trust model as the polling GET
  // endpoint, just keyed differently.
  //
  // Stripe-degraded mode: if the Stripe API call fails (timeout, 5xx,
  // unconfigured key), we return our local view with
  // `stripe_status: 'unavailable'`. The whole point of this endpoint
  // is to be a fallback; failing because Stripe is down would defeat it.
  async verifyCheckout(sessionId) {
    if (!sessionId) throw new NotFoundError('Checkout session');
    const order = await Order.findOne({
      where: { stripe_session_id: sessionId },
    });
    if (!order) throw new NotFoundError('Checkout session');

    // Look up the workspace slug separately — we want to return it
    // so the client can build the receipt URL without an extra round
    // trip.
    const ws = await Workspace.findByPk(order.workspace_id);
    const local = {
      order_id: order.id,
      slug: ws?.slug || null,
      local_status: order.status,
      total: Number(order.total),
      currency: order.currency,
      paid_at: order.paid_at,
    };

    // Stripe cross-check. Best-effort: log and degrade if anything
    // goes wrong.
    let stripeView = { stripe_status: 'unavailable', stripe_payment_status: null };
    if (isStripeConfigured()) {
      try {
        const session = await getStripe().checkout.sessions.retrieve(sessionId);
        stripeView = {
          stripe_status: session.status || 'unknown',
          stripe_payment_status: session.payment_status || null,
        };
      } catch (err) {
        logger.warn(
          { err: err?.message, sessionId },
          'verify: stripe session retrieve failed; returning local-only view',
        );
      }
    }

    return {
      ...local,
      ...stripeView,
      verified_at: new Date().toISOString(),
    };
  },

  // GET /v1/public/stores/:slug/orders/:order_id?session_id=…
  //
  // Read-only order projection for the Payment Success page. The
  // page polls this while `status === 'pending'` and stops once the
  // webhook flips the order to `paid` / `cancelled` / `failed`. This
  // endpoint NEVER mutates state — the webhook is the source of
  // truth, here we just observe.
  //
  // Auth model:
  //   - Tenant scope by slug (caller already resolved).
  //   - `session_id` must match the order's `stripe_session_id`.
  //     Stripe's session id is high-entropy (~70 chars, opaque) and
  //     only Stripe + the customer who completed checkout have it,
  //     so it's a sufficient bearer secret for showing the receipt.
  //   - Any mismatch → 404. We don't 403 (which would confirm the
  //     order exists), and we don't 200 with an empty body (which
  //     would give a confused UX). 404 collapses "no such order" and
  //     "wrong session id" into one indistinguishable response.
  //
  // No caching headers — order state changes via the webhook and the
  // page polls; we want the freshest value every request.
  async getCustomerOrder(workspaceId, orderId, sessionId) {
    if (!orderId || !sessionId) throw new NotFoundError('Order');
    const order = await Order.findOne({
      where: {
        id: orderId,
        workspace_id: workspaceId,
        stripe_session_id: sessionId,
      },
    });
    if (!order) throw new NotFoundError('Order');

    const items = await OrderItem.findAll({
      where: { order_id: order.id },
      order: [['created_at', 'ASC']],
    });

    return {
      id: order.id,
      status: order.status,
      paid_at: order.paid_at,
      currency: order.currency,
      contact_email: order.contact_email,
      contact_name: order.contact_name,
      shipping_address: order.shipping_address,
      subtotal: Number(order.subtotal),
      discount_amount: Number(order.discount_amount),
      shipping_amount: Number(order.shipping_amount),
      tax_amount: Number(order.tax_amount),
      total: Number(order.total),
      discount_code_snapshot: order.discount_code_snapshot,
      items: items.map((it) => ({
        product_name: it.product_name,
        variation_name: it.variation_name,
        product_sku: it.product_sku,
        image_url: it.image_url,
        qty: it.qty,
        unit_price: Number(it.unit_price),
        line_total: Number(it.line_total),
      })),
    };
  },
};

function round2(n) {
  return Math.round(Number(n || 0) * 100) / 100;
}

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
  const ms = new Date(row.created_at ?? row.createdAt).getTime();
  return Buffer.from(`${ms}_${row.id}`, 'utf8').toString('base64url');
}

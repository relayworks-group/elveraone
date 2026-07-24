import { Op } from 'sequelize';
import {
  applyDiscountToLines,
  isCustomerEligibleForDiscount,
  isProductEligibleForDiscount,
} from '@elvera/shared';
import { db } from '../../db/models/index.js';
import { sequelize } from '../../db/connection.js';
import { AppError, ValidationError } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';
import { config } from '../../lib/config.js';
import { getStripe } from '../../integrations/stripe/index.js';
import { composeTotals, computeShipping } from './pricing.js';

const { Order, OrderItem, Product, ProductVariation, StoreSettings, DiscountCode, Workspace, Customer } = db;

/**
 * Server-side checkout-session creation.
 *
 * Pipeline:
 *   1. Resolve products & their CURRENT prices (client values ignored).
 *   2. Validate + apply discount if supplied (single-code only for v1).
 *   3. Compute shipping from the workspace zones + the customer's country.
 *   4. Compose totals (GST-inclusive, AUD).
 *   5. In a DB transaction:
 *        a. Atomically decrement stock for every tracked product.
 *        b. Insert Order (pending) + OrderItems.
 *        c. The (workspace_id, idempotency_key) unique index handles
 *           idempotent replay even if the Redis middleware misses.
 *   6. Create the Stripe Checkout session (passing the Idempotency-Key
 *      through to Stripe so their side dedupes too).
 *   7. Persist the Stripe ids back onto the Order.
 *
 * Returns `{ order_id, url, status }`.
 *
 * Discount usage is NOT incremented here — that happens in the payment
 * webhook when the session reaches `paid`.
 */
export const checkoutService = {
  async createSession({ workspace_id, slug, body, idempotencyKey }) {
    const { lines, contact, shipping_address, discount_code, channel, marketing_opt_in } = body;

    // Idempotency: belt-and-braces. The middleware caches the HTTP
    // response in Redis; the unique index on (workspace_id,
    // idempotency_key) is the DB-level second line of defence in case
    // Redis is down. A replay with the same key reuses the existing
    // Order row instead of creating a duplicate.
    const existing = await Order.findOne({
      where: { workspace_id, idempotency_key: idempotencyKey },
    });
    if (existing) {
      return {
        order_id: existing.id,
        url: existing.stripe_checkout_url,
        status: existing.status,
      };
    }

    // ─── 0. Payment routing gate (Stripe Connect, ADR 0001) ───────
    // Storefront funds settle into the MERCHANT's connected account, not
    // Elvera's. A store that hasn't finished Connect onboarding (no
    // account, or charges not yet enabled) can't take payments — fail
    // fast, before creating an order or touching stock.
    const workspace = await Workspace.findByPk(workspace_id);
    if (!workspace?.stripe_account_id || !workspace.stripe_charges_enabled) {
      throw new ValidationError('This store is not accepting online payments yet', {
        reason: 'payments_not_enabled',
      });
    }

    // ─── 1. Resolve products + variations ─────────────────────────
    const productIds = lines.map((l) => l.product_id);
    const products = await Product.findAll({
      where: {
        workspace_id,
        visible_website: true,
        id: { [Op.in]: productIds },
      },
    });
    const productById = new Map(products.map((p) => [p.id, p]));

    const variationIds = lines.map((l) => l.variation_id).filter(Boolean);
    const variations = variationIds.length
      ? await ProductVariation.findAll({
          where: { workspace_id, is_active: true, id: { [Op.in]: variationIds } },
        })
      : [];
    const variationById = new Map(variations.map((v) => [v.id, v]));

    // A variation line is only valid when the variation exists, is
    // active, AND belongs to the product on the same line — otherwise a
    // crafted payload could buy product A at product B's variation price.
    const missing = lines.filter((l) => {
      if (!productById.has(l.product_id)) return true;
      if (!l.variation_id) return false;
      const v = variationById.get(l.variation_id);
      return !v || v.product_id !== l.product_id;
    });
    if (missing.length > 0) {
      throw new ValidationError('One or more products are unavailable', {
        reason: 'product_unavailable',
        product_ids: missing.map((l) => l.product_id),
      });
    }

    // Snapshot the price + tax_rate the customer actually pays. Variation
    // lines price from the variation row; prefer sale_price when set.
    const resolvedLines = lines.map((l) => {
      const p = productById.get(l.product_id);
      const v = l.variation_id ? variationById.get(l.variation_id) : null;
      const priced = v || p;
      const regular = Number(priced.price) || 0;
      const sale = priced.sale_price != null ? Number(priced.sale_price) : null;
      const unit_price = sale != null && sale > 0 && sale < regular ? sale : regular;
      const qty = Number(l.qty);
      return {
        product: p,
        variation: v,
        product_id: p.id,
        variation_id: v?.id || null,
        variation_name: v?.name || null,
        product_name: v ? `${p.name} — ${v.name}` : p.name,
        product_sku: v?.sku || p.sku || null,
        image_url: v?.image_url || p.image_url || (Array.isArray(p.images) ? p.images[0] : null) || null,
        unit_price,
        qty,
        line_total: Math.round(unit_price * qty * 100) / 100,
        tax_rate: p.tax_rate != null ? Number(p.tax_rate) : null,
      };
    });

    // Pre-flight stock check. The atomic decrement in the transaction
    // is the source of truth — this just lets us return a clear error
    // for the common case without burning a transaction. Variation
    // lines check the variation's own stock when it's tracked
    // (stock_quantity set); a NULL variation stock falls back to the
    // product-level pool.
    const outOfStock = resolvedLines.filter((ln) => {
      const p = ln.product;
      if (!p.track_inventory) return false;
      if (ln.variation && ln.variation.stock_quantity != null) {
        return Number(ln.variation.stock_quantity) < ln.qty;
      }
      return (Number(p.stock_quantity) || 0) < ln.qty;
    });
    if (outOfStock.length > 0) {
      throw new ValidationError('One or more products are out of stock', {
        reason: 'out_of_stock',
        product_ids: outOfStock.map((ln) => ln.product_id),
      });
    }

    // ─── 2. Settings + discount ───────────────────────────────────
    const settings = await StoreSettings.findOne({ where: { workspace_id } });

    let discount = null;
    let discount_amount = 0;
    let giftLines = []; // [{ product_id, qty }] from a free_gift discount

    const discountCart = () =>
      resolvedLines.map((ln) => ({
        product: {
          id: ln.product.id,
          category_id: ln.product.category_id,
          tags: ln.product.tags || [],
        },
        qty: ln.qty,
        unit_price: ln.unit_price,
      }));

    if (discount_code) {
      discount = await DiscountCode.findOne({
        where: { workspace_id, code: String(discount_code).toUpperCase() },
      });
      if (!discount) {
        throw new ValidationError('Discount code is not valid', {
          reason: 'discount_invalid',
          discount_reason: 'not_found',
        });
      }
      const verdict = checkDiscountApplies({
        discount,
        resolvedLines,
        contact_email: contact.email,
        channel,
      });
      if (verdict.reason) {
        throw new ValidationError('Discount code is not valid', {
          reason: 'discount_invalid',
          discount_reason: verdict.reason,
        });
      }
      const applied = applyDiscountToLines(discount.toJSON(), discountCart());
      discount_amount = applied.discount_amount;
      giftLines = applied.gift_lines;
    } else {
      const autos = await DiscountCode.findAll({
        where: { workspace_id, trigger: 'automatic', is_active: true },
      });
      let best = null;
      for (const d of autos) {
        if (
          checkDiscountApplies({ discount: d, resolvedLines, contact_email: contact.email, channel }).reason
        ) {
          continue;
        }
        const applied = applyDiscountToLines(d.toJSON(), discountCart());
        const benefit = applied.discount_amount + applied.gift_lines.length;
        if (benefit > 0 && (!best || benefit > best.benefit)) {
          best = { discount: d, applied, benefit };
        }
      }
      if (best) {
        discount = best.discount;
        discount_amount = best.applied.discount_amount;
        giftLines = best.applied.gift_lines;
      }
    }

    // Append free-gift lines at $0 so they're recorded on the order. Gifts are
    // free (excluded from the Stripe charge) and best-effort on stock — a sold-
    // out gift must not block a paid sale.
    if (giftLines.length) {
      const giftProducts = await Product.findAll({
        where: { workspace_id, id: { [Op.in]: giftLines.map((g) => g.product_id) } },
      });
      const giftById = new Map(giftProducts.map((p) => [p.id, p]));
      for (const g of giftLines) {
        const gp = giftById.get(g.product_id);
        if (!gp) continue; // gift product removed since the discount was set up
        const qty = Math.max(1, Number(g.qty) || 1);
        resolvedLines.push({
          product: gp,
          variation: null,
          product_id: gp.id,
          variation_id: null,
          variation_name: null,
          product_name: gp.name,
          product_sku: gp.sku || null,
          image_url: gp.image_url || (Array.isArray(gp.images) ? gp.images[0] : null) || null,
          unit_price: 0,
          qty,
          line_total: 0,
          tax_rate: gp.tax_rate != null ? Number(gp.tax_rate) : null,
          is_gift: true,
        });
      }
    }

    // ─── 3. Shipping ──────────────────────────────────────────────
    const linesSubtotal = resolvedLines.reduce((s, ln) => s + ln.line_total, 0);
    const subtotal_after_discount = Math.max(0, linesSubtotal - discount_amount);
    const shippingResult = computeShipping({
      zones: settings?.shipping_zones,
      free_shipping_threshold: settings?.free_shipping_threshold,
      subtotal_after_discount,
      country: shipping_address.country,
    });
    if (shippingResult.reason === 'unsupported_country') {
      throw new ValidationError('We do not ship to this country', {
        reason: 'unsupported_country',
        country: shipping_address.country,
      });
    }

    // ─── 4. Totals ────────────────────────────────────────────────
    const totals = composeTotals({
      lines: resolvedLines,
      discount_amount,
      shipping_amount: shippingResult.amount,
      gstRegistered: !!settings?.gst_registered,
    });

    // ─── 5. Atomic write ──────────────────────────────────────────
    const order = await sequelize.transaction(async (t) => {
      for (const ln of resolvedLines) {
        if (ln.is_gift) continue; // gifts are best-effort — never block the sale
        if (!ln.product.track_inventory) continue;
        if (ln.variation && ln.variation.stock_quantity != null) {
          const [affected] = await ProductVariation.update(
            { stock_quantity: sequelize.literal(`stock_quantity - ${Number(ln.qty)}`) },
            {
              where: {
                id: ln.variation_id,
                workspace_id,
                stock_quantity: { [Op.gte]: ln.qty },
              },
              transaction: t,
            },
          );
          if (affected === 0) {
            throw new ValidationError('Stock changed during checkout', {
              reason: 'out_of_stock',
              product_ids: [ln.product_id],
            });
          }
          continue;
        }
        const [affected] = await Product.update(
          { stock_quantity: sequelize.literal(`stock_quantity - ${Number(ln.qty)}`) },
          {
            where: {
              id: ln.product_id,
              workspace_id,
              stock_quantity: { [Op.gte]: ln.qty },
            },
            transaction: t,
          },
        );
        if (affected === 0) {
          throw new ValidationError('Stock changed during checkout', {
            reason: 'out_of_stock',
            product_ids: [ln.product_id],
          });
        }
      }

      const created = await Order.create(
        {
          workspace_id,
          status: 'pending',
          channel: channel || 'storefront',
          contact_email: contact.email,
          contact_name: contact.name || null,
          contact_phone: contact.phone || null,
          shipping_address,
          subtotal: totals.subtotal,
          discount_amount: totals.discount_amount,
          shipping_amount: totals.shipping_amount,
          tax_amount: totals.tax_amount,
          total: totals.total,
          currency: 'AUD',
          discount_code_id: discount?.id || null,
          discount_code_snapshot: discount
            ? {
                code: discount.code,
                type: discount.type,
                value: Number(discount.value),
                name: discount.name || null,
              }
            : null,
          idempotency_key: idempotencyKey,
        },
        { transaction: t },
      );

      await OrderItem.bulkCreate(
        resolvedLines.map((ln) => ({
          workspace_id,
          order_id: created.id,
          product_id: ln.product_id,
          variation_id: ln.variation_id,
          variation_name: ln.variation_name,
          product_name: ln.product_name,
          product_sku: ln.product_sku,
          image_url: ln.image_url,
          qty: ln.qty,
          unit_price: ln.unit_price,
          // Cost snapshot used by the COGS posting when payment is
          // confirmed. NULL = product had no cost_price set at sale
          // time; posting skips COGS for that line + logs.
          cost_price_snapshot: ln.product.cost_price != null ? Number(ln.product.cost_price) : null,
          line_total: ln.line_total,
          tax_rate: ln.tax_rate,
        })),
        // beforeCreate (ULID generation) only fires per-row with
        // individualHooks — bulkCreate alone would insert NULL ids.
        { transaction: t, individualHooks: true },
      );

      return created;
    });

    // ─── 5b. Marketing consent → CRM contact ──────────────────────
    if (marketing_opt_in) {
      try {
        await upsertMarketingContact({
          workspaceId: workspace_id,
          email: contact.email,
          name: contact.name,
          phone: contact.phone,
          address: shipping_address,
        });
      } catch (err) {
        logger.warn({ err, workspaceId: workspace_id }, 'checkout: marketing contact upsert failed');
      }
    }

    // ─── 6. Stripe Checkout session ───────────────────────────────
    const baseStorefront = config.storefrontBaseUrl;
    const successUrl = `${baseStorefront}/store/${slug}/checkout/success?order_id=${order.id}&session_id={CHECKOUT_SESSION_ID}`;
    const cancelUrl = `${baseStorefront}/store/${slug}/cart?checkout_cancelled=1`;

    const feeBps = config.stripe.platformFeeBps || 0;
    const applicationFeeAmount = feeBps > 0 ? Math.round((Number(totals.total) * 100 * feeBps) / 10000) : 0;

    let stripeSession;
    try {
      stripeSession = await getStripe().checkout.sessions.create(
        {
          mode: 'payment',
          customer_email: contact.email,
          line_items: buildStripeLineItems(resolvedLines, totals, discount),
          success_url: successUrl,
          cancel_url: cancelUrl,
          metadata: {
            order_id: order.id,
            workspace_id,
            slug,
          },
          payment_intent_data: {
            metadata: { order_id: order.id, workspace_id },
            transfer_data: { destination: workspace.stripe_account_id },
            ...(applicationFeeAmount > 0 ? { application_fee_amount: applicationFeeAmount } : {}),
          },
          // AU GST is embedded in the inclusive price — we surface it
          // to Stripe as a tax line via `tax_amount` on the receipt
          // (handled by the webhook); the customer-facing total
          // matches what they saw on the cart.
        },
        { idempotencyKey },
      );
    } catch (err) {
      // The Order is already created (and stock is decremented). Mark
      // it failed so the inventory release job can find it. Surface a
      // typed error to the client.
      logger.error({ err, orderId: order.id }, 'stripe checkout session create failed');
      await order.update({ status: 'failed' });
      throw new AppError(
        'Payment provider unavailable; the order was reserved and can be retried',
        503,
        'stripe_failed',
      );
    }

    await order.update({
      stripe_session_id: stripeSession.id,
      stripe_payment_intent_id:
        typeof stripeSession.payment_intent === 'string' ? stripeSession.payment_intent : null,
      stripe_checkout_url: stripeSession.url,
    });

    return {
      order_id: order.id,
      url: stripeSession.url,
      status: 'pending',
    };
  },
};

// ─── Helpers ──────────────────────────────────────────────────────

/**
 * Mini-version of the public validate endpoint's gating, inlined so
 * checkout doesn't go through the HTTP layer. Returns either
 * `{ reason: '<typed>' }` or `{}` for "no objection".
 *
 * Mirrors `publicService.validateDiscountCode` — keep them aligned.
 */
function checkDiscountApplies({ discount, resolvedLines, contact_email, channel }) {
  if (!discount.is_active) return { reason: 'inactive' };
  const now = new Date();
  if (discount.start_date && new Date(discount.start_date) > now) {
    return { reason: 'not_started' };
  }
  if (discount.expiry_date) {
    const expiry = new Date(discount.expiry_date);
    expiry.setUTCHours(23, 59, 59, 999);
    if (expiry < now) return { reason: 'expired' };
  }
  if (discount.usage_limit != null && Number(discount.times_used) >= Number(discount.usage_limit)) {
    return { reason: 'exhausted' };
  }
  if (discount.channels && discount.channels[channel] === false) {
    return { reason: 'channel_not_allowed' };
  }
  if (!isCustomerEligibleForDiscount(contact_email, discount)) {
    return { reason: 'customer_not_eligible' };
  }
  const cart_subtotal = resolvedLines.reduce((s, ln) => s + ln.unit_price * ln.qty, 0);
  if (Number(discount.minimum_order || 0) > 0 && cart_subtotal < Number(discount.minimum_order)) {
    return { reason: 'minimum_not_met' };
  }
  if (discount.type === 'percentage' || discount.type === 'fixed') {
    const eligible = resolvedLines.some((ln) =>
      isProductEligibleForDiscount(
        {
          id: ln.product.id,
          category_id: ln.product.category_id,
          tags: ln.product.tags || [],
        },
        discount,
      ),
    );
    if (!eligible) return { reason: 'no_eligible_lines' };
  }
  return {};
}

/**
 * Stripe `line_items` from our resolved cart. Strategy:
 *   - One Stripe line per product line, at the SNAPSHOT unit_price.
 *   - If a discount applies, add a single negative-amount adjustment
 *     line. Stripe doesn't accept negative line items directly, so we
 *     model the discount by reducing one of the lines. v1 keeps it
 *     simple: spread the discount over the cart by lowering each
 *     line's unit price proportionally and rounding to integer cents
 *     — the sum still matches `totals.total`.
 *   - Shipping appears as its own line. Stripe also accepts
 *     `shipping_options`; we keep it as a line item so the receipt
 *     shows the breakdown.
 *
 * Stripe expects unit_amount in cents.
 */
/**
 * Upsert a CRM contact from a marketing opt-in at checkout. Matched by
 * (workspace_id, email). Existing rows are flagged consented (and gain a phone
 * if they didn't have one); new rows are created as a website-sourced contact.
 * The consent timestamp + source are recorded for the AU Spam Act audit trail.
 */
async function upsertMarketingContact({ workspaceId, email, name, phone, address }) {
  const normEmail = String(email || '')
    .trim()
    .toLowerCase();
  if (!normEmail) return;
  const consent = {
    marketing_consent: true,
    marketing_consent_at: new Date(),
    marketing_consent_source: 'checkout',
  };
  const existing = await Customer.findOne({ where: { workspace_id: workspaceId, email: normEmail } });
  if (existing) {
    await existing.update({
      ...consent,
      phone: existing.phone || phone || null,
    });
    return;
  }
  await Customer.create({
    workspace_id: workspaceId,
    name: (name && name.trim()) || normEmail,
    email: normEmail,
    phone: phone || null,
    city: address?.city || null,
    source: 'website',
    segment: 'retail',
    status: 'active',
    ...consent,
  });
}

function buildStripeLineItems(allLines, totals, discount) {
  const resolvedLines = allLines.filter((ln) => !ln.is_gift);
  const discountCents = Math.round(Number(totals.discount_amount) * 100);
  const linesCents = resolvedLines.map((ln) => Math.round(ln.line_total * 100));
  const linesSubtotalCents = linesCents.reduce((s, c) => s + c, 0);

  const sharedCents = (() => {
    if (discountCents === 0 || linesSubtotalCents === 0) {
      return new Array(linesCents.length).fill(0);
    }
    const raw = linesCents.map((c) => (c * discountCents) / linesSubtotalCents);
    const floored = raw.map((v) => Math.floor(v));
    const remaining = discountCents - floored.reduce((s, v) => s + v, 0);
    const fractions = raw.map((v, i) => ({ i, frac: v - Math.floor(v) })).sort((a, b) => b.frac - a.frac);
    for (let k = 0; k < remaining; k += 1) floored[fractions[k % fractions.length].i] += 1;
    return floored;
  })();

  const productLines = resolvedLines.map((ln, idx) => {
    const lineCents = linesCents[idx] - sharedCents[idx];
    const unitCents = Math.max(0, Math.round(lineCents / ln.qty));
    return {
      quantity: ln.qty,
      price_data: {
        currency: 'aud',
        unit_amount: unitCents,
        product_data: {
          name:
            discount && sharedCents[idx] > 0
              ? `${ln.product_name} (${discount.code} applied)`
              : ln.product_name,
          metadata: ln.product_sku ? { sku: ln.product_sku } : undefined,
        },
      },
    };
  });

  const shippingCents = Math.round(Number(totals.shipping_amount) * 100);
  if (shippingCents > 0) {
    productLines.push({
      quantity: 1,
      price_data: {
        currency: 'aud',
        unit_amount: shippingCents,
        product_data: { name: 'Shipping' },
      },
    });
  }

  return productLines;
}

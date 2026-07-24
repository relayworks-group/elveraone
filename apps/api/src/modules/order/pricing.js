/**
 * Pure money math for checkout. No DB access, no Stripe — just functions
 * that take resolved input and return numbers. Keeps the service layer
 * easy to reason about and the math easy to test in isolation.
 *
 * Currency: AUD throughout. All values are 2dp dollars (DECIMAL(14,2) in
 * the schema), not cents.
 *
 * Tax model: AU GST is tax-inclusive. When a workspace is
 * `gst_registered`, product prices already include 10% GST, and we
 * surface the GST component (`amount / 11`) as `tax_amount` for the
 * receipt. We don't add GST on top; the customer sees the same total
 * they saw on the cart.
 */

export function round2(n) {
  return Math.round(Number(n || 0) * 100) / 100;
}

/**
 * Match the customer's shipping country to a zone. Returns
 * `{ zone, free }` or `null` if no zone matches.
 *
 * Behaviour with no zones configured: returns `{ zone: null, free: true }`
 * so the order proceeds with zero shipping — a fresh storefront should
 * still be able to take its first order without first configuring zones.
 */
export function matchShippingZone(zones, country) {
  if (!Array.isArray(zones) || zones.length === 0) {
    return { zone: null, free: true };
  }
  const needle = String(country || '').toUpperCase();
  const zone = zones.find((z) => (z.countries || []).some((c) => String(c).toUpperCase() === needle));
  return zone ? { zone, free: false } : null;
}

/**
 * Shipping cost. Free shipping applies in any of:
 *   - No zones configured (treat the world as free)
 *   - Zone-level `free_over` met by the post-discount subtotal
 *   - Workspace-level `free_shipping_threshold` met by the post-discount
 *     subtotal
 *
 * Returns `{ amount, reason }` where reason is one of `free_no_zones |
 * free_over_threshold | free_workspace_threshold | flat | unsupported_country`.
 * `unsupported_country` is a fatal — the caller should reject the order.
 */
export function computeShipping({ zones, free_shipping_threshold, subtotal_after_discount, country }) {
  const match = matchShippingZone(zones, country);
  if (!match) return { amount: 0, reason: 'unsupported_country' };

  const { zone, free } = match;
  if (free) return { amount: 0, reason: 'free_no_zones' };

  if (
    free_shipping_threshold != null &&
    Number(free_shipping_threshold) > 0 &&
    Number(subtotal_after_discount) >= Number(free_shipping_threshold)
  ) {
    return { amount: 0, reason: 'free_workspace_threshold' };
  }

  if (
    zone.free_over != null &&
    Number(zone.free_over) > 0 &&
    Number(subtotal_after_discount) >= Number(zone.free_over)
  ) {
    return { amount: 0, reason: 'free_over_threshold' };
  }

  return { amount: round2(zone.rate), reason: 'flat' };
}

/**
 * GST embedded in a tax-inclusive amount. AU standard: tax = amount / 11.
 * Returns 0 when the workspace isn't gst-registered.
 *
 * `taxRate` lets a future ticket override the workspace default (e.g.
 * per-product zero-rated items). Defaults to 10. Pass null/undefined to
 * use the default.
 */
export function gstFromInclusive(amount, { gstRegistered, taxRate = 10 } = {}) {
  if (!gstRegistered) return 0;
  const rate = Number(taxRate) || 0;
  if (rate <= 0) return 0;
  // Inclusive-of-GST → GST = amount * rate / (100 + rate)
  return round2((Number(amount) || 0) * (rate / (100 + rate)));
}

/**
 * Compose the final money fields for an order. Inputs are already
 * server-resolved (no client prices touched).
 *
 *   subtotal             = sum of line_total (unit_price * qty)
 *   discount_amount      = output of applyDiscountToLines (clipped at subtotal)
 *   shipping_amount      = computeShipping().amount
 *   total                = subtotal - discount + shipping  (all GST-inclusive)
 *   tax_amount           = GST embedded in `total` when registered
 */
export function composeTotals({ lines, discount_amount = 0, shipping_amount = 0, gstRegistered }) {
  const subtotal = round2((lines || []).reduce((s, ln) => s + Number(ln.unit_price) * Number(ln.qty), 0));
  const safeDiscount = Math.min(round2(discount_amount), subtotal);
  const subtotal_after_discount = round2(subtotal - safeDiscount);
  const total = round2(subtotal_after_discount + Number(shipping_amount || 0));
  const tax_amount = gstFromInclusive(total, { gstRegistered });
  return {
    subtotal,
    discount_amount: safeDiscount,
    shipping_amount: round2(shipping_amount),
    subtotal_after_discount,
    tax_amount,
    total,
  };
}

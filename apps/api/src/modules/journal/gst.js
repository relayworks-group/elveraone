/** GST helpers for Australian 10% GST. */

export const GST_RATE = 0.1;

export function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

/** Integer cents — use for exact equality comparisons. */
export function cents(n) {
  return Math.round(Number(n) * 100);
}

/** GST component of a GST-inclusive amount (amount / 11). */
export function gstFromInclusive(amount) {
  return round2(Number(amount) / 11);
}

/** GST added on top of a GST-exclusive amount (amount * 10%). */
export function gstFromExclusive(amount) {
  return round2(Number(amount) * GST_RATE);
}

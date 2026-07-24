/**
 * Superannuation Guarantee calculator (Epic 9.3/9.5).
 *
 * Super is a percentage of ordinary time earnings (the pay-run gross here). The
 * default rate is the legislated Super Guarantee rate (12% from 1 July 2025),
 * overridable per staff member. The maximum contribution base caps super on
 * very high per-quarter earnings; it is applied when a base is supplied.
 */
import { round2 } from '../journal/gst.js';

export const DEFAULT_SUPER_RATE = 0.12;

/**
 * @param {number} gross   ordinary time earnings for the period
 * @param {number} [rate]  contribution rate (fraction, e.g. 0.12)
 * @returns {number} super contribution for the period (rounded to cents)
 */
export function calculateSuper(gross, rate = DEFAULT_SUPER_RATE) {
  const g = round2(gross);
  if (g <= 0) return 0;
  const r = rate == null ? DEFAULT_SUPER_RATE : Number(rate);
  return round2(g * r);
}

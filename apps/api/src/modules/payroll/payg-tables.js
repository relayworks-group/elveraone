/**
 * Australian PAYG withholding — statutory income-tax brackets per financial year.
 *
 * PAYG withholding on wages is the pay-as-you-go instalment of the employee's
 * annual income tax. We compute it the transparent way: annualise the pay,
 * apply the ATO marginal rate scale for the relevant tax scale, add the Medicare
 * levy where it applies, then divide the annual tax back across the pay periods.
 * (The ATO's NAT 1004 coefficient tables are a per-period linearisation of these
 * same brackets; using the brackets directly keeps the numbers auditable and the
 * per-FY update a data-only change to this file.)
 *
 * Tax scales (matching StaffMember.tax_scale):
 *   '1' — resident, tax-free threshold NOT claimed (taxed from the first dollar)
 *   '2' — resident, tax-free threshold claimed (default, most employees)
 *   '3' — foreign resident (no threshold, no Medicare levy)
 *   '4' — no TFN provided (flat top rate)
 *
 * Brackets are `{ upTo, rate }` in ascending order; `upTo: null` = the top bracket.
 * Source: ATO "Individual income tax rates" + Schedule 1 (NAT 1004).
 */

// Resident rates effective 1 July 2024 (Stage 3), unchanged for 2025-26.
const RESIDENT_2024_25 = [
  { upTo: 18200, rate: 0 },
  { upTo: 45000, rate: 0.16 },
  { upTo: 135000, rate: 0.3 },
  { upTo: 190000, rate: 0.37 },
  { upTo: null, rate: 0.45 },
];

// Foreign-resident rates effective 1 July 2024 (no tax-free threshold, no Medicare).
const FOREIGN_2024_25 = [
  { upTo: 135000, rate: 0.3 },
  { upTo: 190000, rate: 0.37 },
  { upTo: null, rate: 0.45 },
];

/**
 * Financial-year tables. Add a new FY key (e.g. '2026-27') when the ATO
 * publishes updated rates; `resolveTables()` falls back to the latest FY that is
 * not after the requested one.
 */
export const TAX_TABLES = {
  '2024-25': { resident: RESIDENT_2024_25, foreign: FOREIGN_2024_25 },
  '2025-26': { resident: RESIDENT_2024_25, foreign: FOREIGN_2024_25 },
};

export const MEDICARE_LEVY_RATE = 0.02;
// Medicare levy low-income shading-in (single, 2024-25 thresholds): nil at/below
// the threshold, phased in at 10% of the excess up to the ceiling, then full 2%.
export const MEDICARE_LOW_INCOME_THRESHOLD = 26000;
export const MEDICARE_PHASE_IN_CEILING = 32500;
export const MEDICARE_PHASE_IN_RATE = 0.1;
export const NO_TFN_RATE = 0.47; // resident, no TFN quoted

/** Pay periods per year for each supported frequency. */
export const PERIODS_PER_YEAR = {
  weekly: 52,
  fortnightly: 26,
  monthly: 12,
};

/** Resolve the tax tables for a financial year, falling back to the latest available. */
export function resolveTables(financialYear) {
  if (financialYear && TAX_TABLES[financialYear]) return TAX_TABLES[financialYear];
  const keys = Object.keys(TAX_TABLES).sort();
  return TAX_TABLES[keys[keys.length - 1]];
}

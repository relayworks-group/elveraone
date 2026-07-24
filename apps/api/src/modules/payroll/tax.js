/**
 * PAYG withholding calculator (Epic 9.3).
 *
 * Annualise the period gross, apply the ATO marginal brackets for the staff
 * member's tax scale (+ Medicare levy where it applies), then divide the annual
 * tax back over the pay periods. Pure and deterministic — unit-tested against
 * published ATO annual-tax figures.
 */
import { round2 } from '../journal/gst.js';
import {
  resolveTables,
  PERIODS_PER_YEAR,
  MEDICARE_LEVY_RATE,
  MEDICARE_LOW_INCOME_THRESHOLD,
  MEDICARE_PHASE_IN_CEILING,
  MEDICARE_PHASE_IN_RATE,
  NO_TFN_RATE,
} from './payg-tables.js';

/** Annual income tax from a set of ascending `{ upTo, rate }` marginal brackets. */
function annualTaxFromBrackets(annualIncome, brackets) {
  let tax = 0;
  let lower = 0;
  for (const band of brackets) {
    const upper = band.upTo == null ? Infinity : band.upTo;
    if (annualIncome <= lower) break;
    const taxableInBand = Math.min(annualIncome, upper) - lower;
    tax += taxableInBand * band.rate;
    lower = upper;
  }
  return tax;
}

/**
 * Medicare levy with the low-income shading-in: nil below the threshold, phased
 * in at 10% of the excess up to the ceiling, then the full 2% of income.
 */
function medicareLevy(annualIncome) {
  if (annualIncome <= MEDICARE_LOW_INCOME_THRESHOLD) return 0;
  if (annualIncome <= MEDICARE_PHASE_IN_CEILING) {
    return (annualIncome - MEDICARE_LOW_INCOME_THRESHOLD) * MEDICARE_PHASE_IN_RATE;
  }
  return annualIncome * MEDICARE_LEVY_RATE;
}

/**
 * Annual PAYG tax (incl. Medicare where applicable) for an annualised income and
 * tax scale. Exported for unit testing against ATO worked examples.
 */
export function annualWithholding(annualIncome, taxScale, financialYear) {
  const tables = resolveTables(financialYear);
  const income = Math.max(0, annualIncome);

  switch (String(taxScale)) {
    case '4': // No TFN — flat top rate, no brackets, no Medicare.
      return income * NO_TFN_RATE;

    case '3': // Foreign resident — no tax-free threshold, no Medicare levy.
      return annualTaxFromBrackets(income, tables.foreign);

    case '1': {
      // Resident, tax-free threshold NOT claimed: tax the first bracket from $0
      // (drop the tax-free band) and apply the Medicare levy.
      const noThreshold = tables.resident.map((b, i) =>
        i === 0 ? { upTo: b.upTo, rate: tables.resident[1].rate } : b,
      );
      return annualTaxFromBrackets(income, noThreshold) + medicareLevy(income);
    }

    case '2': // Resident, tax-free threshold claimed (default).
    default:
      return annualTaxFromBrackets(income, tables.resident) + medicareLevy(income);
  }
}

/**
 * PAYG amount to withhold for a single pay period.
 * @param {object} p
 * @param {number} p.gross         gross earnings for the period
 * @param {string} p.payFrequency  'weekly' | 'fortnightly' | 'monthly'
 * @param {string} p.taxScale      '1' | '2' | '3' | '4'
 * @param {string} [p.financialYear]
 * @returns {number} amount to withhold (rounded to cents)
 */
export function calculatePaygWithholding({ gross, payFrequency, taxScale, financialYear }) {
  const periods = PERIODS_PER_YEAR[payFrequency];
  if (!periods) throw new Error(`Unsupported pay frequency: ${payFrequency}`);
  const g = round2(gross);
  if (g <= 0) return 0;

  const annualIncome = g * periods;
  const annualTax = annualWithholding(annualIncome, taxScale, financialYear);
  const perPeriod = annualTax / periods;
  // Never withhold more than the gross.
  return Math.min(round2(perPeriod), g);
}

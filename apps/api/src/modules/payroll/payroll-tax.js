/**
 * Australian payroll calculations (Jira 9.2 / 9.3).
 *
 * IMPORTANT: PAYG here is a simplified ANNUALISED estimate off the resident
 * income-tax brackets — it is not the ATO's exact per-period withholding
 * schedules (which include Medicare levy, tax-free-threshold flags, HELP, etc.).
 * It's accurate enough to run and review a pay run; certified withholding
 * tables can replace `annualIncomeTax` later without touching callers.
 *
 * Super is the Super Guarantee percentage applied to ordinary earnings.
 */

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

// Super Guarantee rate — 12% from 1 July 2025.
export const DEFAULT_SUPER_RATE = 0.12;

const PERIODS_PER_YEAR = { weekly: 52, fortnightly: 26, monthly: 12 };

// Resident income-tax brackets (2024–25). [upTo, marginalRate]; the last band
// is open-ended (upTo = Infinity).
const TAX_BRACKETS = [
  { upTo: 18200, rate: 0 },
  { upTo: 45000, rate: 0.16 },
  { upTo: 135000, rate: 0.3 },
  { upTo: 190000, rate: 0.37 },
  { upTo: Infinity, rate: 0.45 },
];

export function periodsPerYear(frequency) {
  return PERIODS_PER_YEAR[frequency] || 26;
}

/** Annual resident income tax on a taxable income, from the brackets above. */
export function annualIncomeTax(annualIncome) {
  const income = Math.max(0, Number(annualIncome) || 0);
  let tax = 0;
  let lower = 0;
  for (const band of TAX_BRACKETS) {
    if (income <= lower) break;
    const taxable = Math.min(income, band.upTo) - lower;
    if (taxable > 0) tax += taxable * band.rate;
    lower = band.upTo;
  }
  return round2(tax);
}

/**
 * Gross for one pay period. Salaried staff earn annual_salary / periods; hourly
 * staff earn rate × hours (hours overriding the staff's standard hours).
 */
export function grossForPeriod(staff, hours) {
  const rate = Number(staff.pay_rate) || 0;
  if (staff.pay_basis === 'hourly') {
    const h = hours != null ? Number(hours) : Number(staff.standard_hours) || 0;
    return round2(rate * h);
  }
  return round2(rate / periodsPerYear(staff.pay_frequency));
}

/**
 * PAYG withholding for a period: annualise the period gross, tax it, divide
 * back to the period. A per-period estimate, not a certified schedule.
 */
export function paygForPeriod(gross, frequency) {
  const n = periodsPerYear(frequency);
  const annualTax = annualIncomeTax(round2(gross) * n);
  return round2(annualTax / n);
}

/** Super Guarantee on a period's gross. */
export function superForPeriod(gross, superRate = DEFAULT_SUPER_RATE) {
  return round2(round2(gross) * Number(superRate));
}

/**
 * Full per-line calculation for a staff member and a pay period.
 * @returns {{ gross, tax, super: number, net }}
 */
export function calcLine(staff, { hours, gross: grossOverride } = {}) {
  const gross = grossOverride != null ? round2(grossOverride) : grossForPeriod(staff, hours);
  const tax = paygForPeriod(gross, staff.pay_frequency);
  const superRate = staff.super_rate != null ? Number(staff.super_rate) / 100 : DEFAULT_SUPER_RATE;
  const superAmount = superForPeriod(gross, superRate);
  const net = round2(gross - tax);
  return { gross, tax, super: superAmount, net };
}

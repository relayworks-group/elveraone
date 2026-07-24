/**
 * Client-side payroll estimate — mirrors the API's payroll-tax.js so the
 * Overview and Employees views can show indicative per-pay figures without
 * first building a pay run. Authoritative figures always come from the pay-run
 * endpoints; these are display-only estimates.
 */

export const SUPER_RATE = 0.12; // Super Guarantee, from 1 July 2025

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

const PERIODS_PER_YEAR = { weekly: 52, fortnightly: 26, monthly: 12 };
export const periodsPerYear = (freq) => PERIODS_PER_YEAR[freq] || 26;

const TAX_BRACKETS = [
  { upTo: 18200, rate: 0 },
  { upTo: 45000, rate: 0.16 },
  { upTo: 135000, rate: 0.3 },
  { upTo: 190000, rate: 0.37 },
  { upTo: Infinity, rate: 0.45 },
];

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

/** Gross for one pay period from a staff record (as returned by GET /staff). */
export function grossFor(staff) {
  const rate = Number(staff.pay_rate) || 0;
  if (staff.pay_basis === 'hourly') {
    return round2(rate * (Number(staff.standard_hours) || 0));
  }
  return round2(rate / periodsPerYear(staff.pay_frequency));
}

export function taxFor(staff) {
  const gross = grossFor(staff);
  const n = periodsPerYear(staff.pay_frequency);
  return round2(annualIncomeTax(gross * n) / n);
}

export function superFor(staff) {
  const rate = staff.super_rate != null ? Number(staff.super_rate) / 100 : SUPER_RATE;
  return round2(grossFor(staff) * rate);
}

export function netFor(staff) {
  return round2(grossFor(staff) - taxFor(staff));
}

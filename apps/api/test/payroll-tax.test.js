/**
 * Payroll calculations (Jira 9.2) — pure unit tests for the PAYG bracket
 * estimate, gross derivation, super, and the combined per-line calc.
 */
import {
  annualIncomeTax,
  grossForPeriod,
  paygForPeriod,
  superForPeriod,
  calcLine,
  periodsPerYear,
  DEFAULT_SUPER_RATE,
} from '../src/modules/payroll/payroll-tax.js';

describe('annualIncomeTax (resident brackets)', () => {
  test('tax-free threshold and bracket boundaries', () => {
    expect(annualIncomeTax(0)).toBe(0);
    expect(annualIncomeTax(18200)).toBe(0);
    expect(annualIncomeTax(45000)).toBe(4288); // 26800 × 16%
    expect(annualIncomeTax(135000)).toBe(31288); // 4288 + 90000 × 30%
    expect(annualIncomeTax(190000)).toBe(51638); // + 55000 × 37%
    expect(annualIncomeTax(200000)).toBe(56138); // + 10000 × 45%
  });
});

describe('gross derivation', () => {
  test('periodsPerYear', () => {
    expect(periodsPerYear('weekly')).toBe(52);
    expect(periodsPerYear('fortnightly')).toBe(26);
    expect(periodsPerYear('monthly')).toBe(12);
  });

  test('salaried gross = annual / periods; hourly = rate × hours', () => {
    expect(grossForPeriod({ pay_basis: 'salary', pay_rate: 78000, pay_frequency: 'fortnightly' })).toBe(3000);
    expect(grossForPeriod({ pay_basis: 'salary', pay_rate: 78000, pay_frequency: 'monthly' })).toBe(6500);
    expect(grossForPeriod({ pay_basis: 'hourly', pay_rate: 30 }, 76)).toBe(2280);
    // Hourly falls back to standard_hours when no hours passed.
    expect(grossForPeriod({ pay_basis: 'hourly', pay_rate: 30, standard_hours: 40 })).toBe(1200);
  });
});

describe('PAYG + super', () => {
  test('paygForPeriod annualises then divides back', () => {
    // gross 3000 fortnightly → annual 78000 → tax 14188 → /26 = 545.69
    expect(paygForPeriod(3000, 'fortnightly')).toBe(545.69);
  });

  test('super guarantee is 12% by default', () => {
    expect(DEFAULT_SUPER_RATE).toBe(0.12);
    expect(superForPeriod(3000)).toBe(360);
    expect(superForPeriod(2280)).toBe(273.6);
  });
});

describe('calcLine', () => {
  test('salaried fortnightly line', () => {
    const staff = { pay_basis: 'salary', pay_rate: 78000, pay_frequency: 'fortnightly' };
    expect(calcLine(staff)).toEqual({ gross: 3000, tax: 545.69, super: 360, net: 2454.31 });
  });

  test('gross override wins over the derived gross', () => {
    const staff = { pay_basis: 'salary', pay_rate: 78000, pay_frequency: 'fortnightly' };
    const line = calcLine(staff, { gross: 4000 });
    expect(line.gross).toBe(4000);
    expect(line.net).toBe(line.gross - line.tax);
  });

  test('per-staff super_rate override (%) is honoured', () => {
    const staff = { pay_basis: 'salary', pay_rate: 78000, pay_frequency: 'fortnightly', super_rate: 15 };
    expect(calcLine(staff).super).toBe(450); // 3000 × 15%
  });
});

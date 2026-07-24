/**
 * Unit tests for the PAYG withholding + super calculators (Epic 9.3).
 * Pure — no DB. Figures cross-checked against ATO 2024-25 individual rates.
 */
import { calculatePaygWithholding, annualWithholding } from '../src/modules/payroll/tax.js';
import { calculateSuper, DEFAULT_SUPER_RATE } from '../src/modules/payroll/super.js';

describe('annualWithholding (2024-25 resident rates)', () => {
  test('scale 2: $80,000 = $14,788 tax + $1,600 Medicare = $16,388', () => {
    expect(Math.round(annualWithholding(80000, '2', '2024-25'))).toBe(16388);
  });

  test('scale 2: income under the tax-free threshold withholds nothing', () => {
    expect(annualWithholding(18000, '2', '2024-25')).toBe(0);
  });

  test('scale 2: Medicare is shaded in for low incomes (nil at $26,000)', () => {
    // $26,000: 16% over the $18,200 threshold = $1,248 tax, no Medicare yet.
    expect(Math.round(annualWithholding(26000, '2', '2024-25'))).toBe(1248);
  });

  test('scale 1 (no tax-free threshold) withholds more than scale 2', () => {
    expect(annualWithholding(50000, '1', '2024-25')).toBeGreaterThan(
      annualWithholding(50000, '2', '2024-25'),
    );
  });

  test('scale 3 (foreign resident): $80,000 taxed at 30% from $0, no Medicare', () => {
    expect(Math.round(annualWithholding(80000, '3', '2024-25'))).toBe(24000);
  });

  test('scale 4 (no TFN): flat 47%', () => {
    expect(annualWithholding(80000, '4', '2024-25')).toBeCloseTo(37600, 2);
  });
});

describe('calculatePaygWithholding (per pay period)', () => {
  test('divides annual tax across pay periods (fortnightly)', () => {
    const gross = 80000 / 26;
    const perPeriod = calculatePaygWithholding({
      gross,
      payFrequency: 'fortnightly',
      taxScale: '2',
      financialYear: '2024-25',
    });
    // ≈ 16388 / 26
    expect(perPeriod).toBeCloseTo(630.31, 0);
  });

  test('no-TFN staff have a flat 47% withheld per period', () => {
    expect(calculatePaygWithholding({ gross: 1000, payFrequency: 'weekly', taxScale: '4' })).toBe(470);
  });

  test('low weekly earnings below the thresholds withhold nothing', () => {
    expect(calculatePaygWithholding({ gross: 300, payFrequency: 'weekly', taxScale: '2' })).toBe(0);
  });

  test('zero / negative gross withholds nothing', () => {
    expect(calculatePaygWithholding({ gross: 0, payFrequency: 'weekly', taxScale: '2' })).toBe(0);
  });

  test('unknown frequency throws', () => {
    expect(() => calculatePaygWithholding({ gross: 100, payFrequency: 'daily', taxScale: '2' })).toThrow();
  });

  test('unknown financial year falls back to the latest table', () => {
    const a = calculatePaygWithholding({
      gross: 2000,
      payFrequency: 'fortnightly',
      taxScale: '2',
      financialYear: '2099-00',
    });
    const b = calculatePaygWithholding({
      gross: 2000,
      payFrequency: 'fortnightly',
      taxScale: '2',
      financialYear: '2025-26',
    });
    expect(a).toBe(b);
  });
});

describe('calculateSuper', () => {
  test('applies the 12% Super Guarantee rate by default', () => {
    expect(DEFAULT_SUPER_RATE).toBe(0.12);
    expect(calculateSuper(1000)).toBe(120);
  });

  test('honours a per-staff override rate', () => {
    expect(calculateSuper(1000, 0.15)).toBe(150);
  });

  test('zero gross yields zero super', () => {
    expect(calculateSuper(0)).toBe(0);
  });
});

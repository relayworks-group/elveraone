import { describe, expect, test } from 'vitest';
import {
  defaultTargetTypeFor,
  isExactAmount,
  scoreCandidate,
  rankCandidates,
  bestCandidate,
  describeTarget,
} from './match-suggest';
import { runSequential } from './bulk';

const moneyOut = { amount: -84.5, date: '2026-08-05', description: 'OFFICEWORKS 1234' };
const moneyIn = { amount: 1250, date: '2026-08-05', description: 'ACME PTY PAYMENT' };

describe('defaultTargetTypeFor', () => {
  test('money in looks for an invoice, money out for an expense', () => {
    expect(defaultTargetTypeFor(moneyIn)).toBe('invoice');
    expect(defaultTargetTypeFor(moneyOut)).toBe('expense');
  });
});

describe('isExactAmount', () => {
  test('compares magnitudes, so a signed line matches an unsigned document', () => {
    expect(isExactAmount(moneyOut, { amount: 84.5 })).toBe(true);
    expect(isExactAmount(moneyOut, { amount: -84.5 })).toBe(true);
    expect(isExactAmount(moneyOut, { amount: 84.51 })).toBe(false);
  });

  test('handles the string amounts the API returns for DECIMAL columns', () => {
    expect(isExactAmount({ amount: '-84.50' }, { amount: '84.50' })).toBe(true);
  });

  test('a candidate with no amount (an account) is never an exact match', () => {
    expect(isExactAmount(moneyOut, { amount: null })).toBe(false);
    expect(isExactAmount(moneyOut, {})).toBe(false);
  });
});

describe('scoreCandidate', () => {
  test('an exact amount outweighs a merely similar description', () => {
    const exactButUnrelated = scoreCandidate(moneyOut, { amount: 84.5, label: 'Zzz Supplies' });
    const wrongAmountSameName = scoreCandidate(moneyOut, { amount: 12, label: 'Officeworks' });
    expect(exactButUnrelated).toBeGreaterThan(wrongAmountSameName);
  });

  test('a nearer date scores higher', () => {
    const near = scoreCandidate(moneyOut, { amount: 1, date: '2026-08-04', label: 'x' });
    const far = scoreCandidate(moneyOut, { amount: 1, date: '2025-01-01', label: 'x' });
    expect(near).toBeGreaterThan(far);
  });

  test('description overlap contributes', () => {
    const overlapping = scoreCandidate(moneyOut, { label: 'Officeworks stationery' });
    const unrelated = scoreCandidate(moneyOut, { label: 'Telstra mobile' });
    expect(overlapping).toBeGreaterThan(unrelated);
  });

  test('tokens of 2 characters or fewer are ignored, so noise cannot score', () => {
    // Every token here is under the 3-character floor, so despite being an
    // identical string the overlap contributes nothing.
    expect(scoreCandidate({ description: 'to of a' }, { label: 'to of a' })).toBe(0);
    // Three characters is the shortest token that counts.
    expect(scoreCandidate({ description: 'gas' }, { label: 'gas' })).toBeGreaterThan(0);
  });
});

describe('rankCandidates', () => {
  test('floats the exact amount to the top of its group', () => {
    const ranked = rankCandidates(moneyOut, {
      expenses: [
        { id: 'e1', label: 'Telstra', amount: 20, date: '2026-08-05' },
        { id: 'e2', label: 'Zzz Supplies', amount: 84.5, date: '2026-08-05' },
        { id: 'e3', label: 'Officeworks', amount: 12, date: '2026-08-05' },
      ],
    });
    expect(ranked.expenses[0].id).toBe('e2');
    expect(ranked.expenses[0].exact).toBe(true);
  });

  test('is stable for equal scores, so the list does not shuffle between renders', () => {
    const groups = {
      accounts: [
        { id: 'a', label: 'Bravo' },
        { id: 'b', label: 'Alpha' },
      ],
    };
    const first = rankCandidates({ amount: -1 }, groups).accounts.map((c) => c.id);
    const second = rankCandidates({ amount: -1 }, groups).accounts.map((c) => c.id);
    expect(first).toEqual(second);
    expect(first).toEqual(['b', 'a']); // alphabetical tie-break
  });

  test('missing groups default to empty rather than throwing', () => {
    expect(rankCandidates(moneyOut)).toEqual({ accounts: [], invoices: [], expenses: [] });
  });
});

describe('bestCandidate', () => {
  test('only ever suggests an exact amount', () => {
    const close = bestCandidate(moneyIn, {
      invoices: [{ id: 'i1', label: 'INV-1', amount: 1249.99, date: '2026-08-05' }],
    });
    expect(close).toBeNull();

    const exact = bestCandidate(moneyIn, {
      invoices: [{ id: 'i1', label: 'INV-1', amount: 1250, date: '2026-08-05' }],
    });
    expect(exact.id).toBe('i1');
  });

  test('prefers the closest-dated exact match when there are several', () => {
    const picked = bestCandidate(moneyIn, {
      invoices: [
        { id: 'old', label: 'INV-1', amount: 1250, date: '2025-01-01' },
        { id: 'new', label: 'INV-2', amount: 1250, date: '2026-08-04' },
      ],
    });
    expect(picked.id).toBe('new');
  });
});

describe('describeTarget', () => {
  test('joins label and sublabel', () => {
    expect(describeTarget({ label: '5100', sublabel: 'Operating Expenses' })).toBe(
      '5100 · Operating Expenses',
    );
    expect(describeTarget({ label: '5100' })).toBe('5100');
    expect(describeTarget(null)).toBe('');
  });
});

describe('runSequential', () => {
  test('reports partial failure instead of throwing', async () => {
    const { ok, failed } = await runSequential([1, 2, 3, 4], async (n) => {
      if (n % 2 === 0) throw new Error(`nope ${n}`);
    });
    expect(ok).toBe(2);
    expect(failed).toHaveLength(2);
    expect(failed[0].item).toBe(2);
  });

  test('runs strictly in order — these are write endpoints', async () => {
    const seen = [];
    await runSequential(['a', 'b', 'c'], async (x) => {
      seen.push(`start-${x}`);
      await Promise.resolve();
      seen.push(`end-${x}`);
    });
    expect(seen).toEqual(['start-a', 'end-a', 'start-b', 'end-b', 'start-c', 'end-c']);
  });
});

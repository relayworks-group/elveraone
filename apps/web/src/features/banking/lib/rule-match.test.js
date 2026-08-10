/**
 * The rule editor's live preview runs `ruleMatches` from @elvera/shared — the
 * SAME function the API's rules engine evaluates. This suite guards that shared
 * contract from the client side: the preview telling a merchant "matches 7
 * transactions" and the server then matching a different 7 is the one failure
 * mode a server-only test cannot catch.
 */
import { describe, expect, test } from 'vitest';
import { ruleMatches, evaluateRules } from '@elvera/shared';

// Shaped exactly as the transactions endpoint returns them, including the
// string amounts that come out of DECIMAL columns.
const txn = (over = {}) => ({
  id: 't1',
  bank_account_id: 'feed-1',
  amount: '-110.00',
  description: 'STRIPE PAYOUT 8891',
  merchant_name: null,
  ...over,
});

describe('ruleMatches — description', () => {
  test('is case-insensitive', () => {
    expect(ruleMatches(txn(), { match_description_contains: 'stripe' })).toBe(true);
    expect(ruleMatches(txn(), { match_description_contains: 'STRIPE' })).toBe(true);
  });

  test('also searches merchant_name', () => {
    const t = txn({ description: 'EFTPOS 1234', merchant_name: 'Officeworks' });
    expect(ruleMatches(t, { match_description_contains: 'officeworks' })).toBe(true);
  });

  test('a non-match is a miss', () => {
    expect(ruleMatches(txn(), { match_description_contains: 'westpac' })).toBe(false);
  });
});

describe('ruleMatches — direction', () => {
  test('money_out matches a negative amount only', () => {
    expect(ruleMatches(txn({ amount: '-10.00' }), { match_direction: 'money_out' })).toBe(true);
    expect(ruleMatches(txn({ amount: '10.00' }), { match_direction: 'money_out' })).toBe(false);
  });

  test('money_in matches a positive amount only', () => {
    expect(ruleMatches(txn({ amount: '10.00' }), { match_direction: 'money_in' })).toBe(true);
    expect(ruleMatches(txn({ amount: '-10.00' }), { match_direction: 'money_in' })).toBe(false);
  });

  test('a zero-amount line matches neither direction', () => {
    expect(ruleMatches(txn({ amount: '0.00' }), { match_direction: 'money_in' })).toBe(false);
    expect(ruleMatches(txn({ amount: '0.00' }), { match_direction: 'money_out' })).toBe(false);
  });
});

describe('ruleMatches — amount', () => {
  test('compares the magnitude, so direction is not double-counted', () => {
    expect(ruleMatches(txn({ amount: '-110.00' }), { match_amount: 110 })).toBe(true);
  });

  test('min and max bound the magnitude', () => {
    const t = txn({ amount: '-110.00' });
    expect(ruleMatches(t, { match_amount_min: 100, match_amount_max: 120 })).toBe(true);
    expect(ruleMatches(t, { match_amount_min: 120 })).toBe(false);
    expect(ruleMatches(t, { match_amount_max: 100 })).toBe(false);
  });

  test('cent-level precision is exact — no float drift', () => {
    expect(ruleMatches(txn({ amount: '-0.30' }), { match_amount: 0.3 })).toBe(true);
    expect(ruleMatches(txn({ amount: '-0.29' }), { match_amount: 0.3 })).toBe(false);
  });
});

describe('ruleMatches — feed scope', () => {
  test('a null bank_account_id means every feed', () => {
    expect(ruleMatches(txn(), { match_description_contains: 'stripe', bank_account_id: null })).toBe(true);
  });

  test('a scoped rule ignores other feeds', () => {
    expect(ruleMatches(txn(), { match_description_contains: 'stripe', bank_account_id: 'feed-2' })).toBe(
      false,
    );
  });
});

describe('evaluateRules', () => {
  test('first match wins, in the order given', () => {
    const rules = [
      { id: 'r1', match_description_contains: 'stripe' },
      { id: 'r2', match_direction: 'money_out' },
    ];
    expect(evaluateRules(txn(), rules).id).toBe('r1');
    expect(evaluateRules(txn(), [...rules].reverse()).id).toBe('r2');
  });

  test('inactive rules are skipped', () => {
    const rules = [
      { id: 'r1', is_active: false, match_description_contains: 'stripe' },
      { id: 'r2', match_description_contains: 'stripe' },
    ];
    expect(evaluateRules(txn(), rules).id).toBe('r2');
  });

  test('no match returns null rather than throwing', () => {
    expect(evaluateRules(txn(), [{ id: 'r1', match_description_contains: 'nope' }])).toBeNull();
    expect(evaluateRules(txn(), [])).toBeNull();
    expect(evaluateRules(txn(), null)).toBeNull();
  });
});

describe('a rule with no conditions', () => {
  test('matches everything — which is why the schema forbids saving one', () => {
    expect(ruleMatches(txn(), { match_direction: 'any' })).toBe(true);
    expect(ruleMatches(txn({ amount: '5.00', description: 'anything' }), {})).toBe(true);
  });
});

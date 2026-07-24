/**
 * Pure-helper unit tests for the CRM/marketing domain logic. These need no
 * database or Redis — they exercise the shared segment matcher, the campaign
 * template renderer, and the unsubscribe-token round-trip.
 */
import { evaluateSegmentCriteria, renderTemplate } from '@elvera/shared';
import { signUnsubscribeToken } from '../src/modules/campaign/unsubscribe.service.js';
import jwt from 'jsonwebtoken';
import { config } from '../src/lib/config.js';

describe('evaluateSegmentCriteria', () => {
  const base = {
    total_spent: 500,
    orders_count: 5,
    tags: ['vip', 'newsletter'],
    unsubscribed_at: null,
    created_at: '2026-01-01T00:00:00.000Z',
  };

  test('empty criteria matches everyone', () => {
    expect(evaluateSegmentCriteria(base, {})).toBe(true);
    expect(evaluateSegmentCriteria(base, undefined)).toBe(true);
  });

  test('AND (all) requires every rule to pass', () => {
    expect(evaluateSegmentCriteria(base, { match: 'all', min_total_spent: 100, min_orders_count: 3 })).toBe(
      true,
    );
    expect(evaluateSegmentCriteria(base, { match: 'all', min_total_spent: 100, min_orders_count: 10 })).toBe(
      false,
    );
  });

  test('OR (any) passes when at least one rule passes', () => {
    expect(evaluateSegmentCriteria(base, { match: 'any', min_total_spent: 1000, min_orders_count: 3 })).toBe(
      true,
    );
    expect(
      evaluateSegmentCriteria(base, { match: 'any', min_total_spent: 1000, min_orders_count: 100 }),
    ).toBe(false);
  });

  test('tags_any matches case-insensitively', () => {
    expect(evaluateSegmentCriteria(base, { tags_any: ['VIP'] })).toBe(true);
    expect(evaluateSegmentCriteria(base, { tags_any: ['wholesale'] })).toBe(false);
  });

  test('unsubscribed filter respects opt-out state', () => {
    expect(evaluateSegmentCriteria(base, { unsubscribed: false })).toBe(true);
    expect(evaluateSegmentCriteria(base, { unsubscribed: true })).toBe(false);
    const optedOut = { ...base, unsubscribed_at: '2026-02-01T00:00:00.000Z' };
    expect(evaluateSegmentCriteria(optedOut, { unsubscribed: true })).toBe(true);
  });

  test('spend and order ranges bound both ends', () => {
    expect(evaluateSegmentCriteria(base, { max_total_spent: 400 })).toBe(false);
    expect(evaluateSegmentCriteria(base, { max_total_spent: 600 })).toBe(true);
  });
});

describe('renderTemplate', () => {
  const customer = { name: 'Jane Doe', email: 'jane@example.com', company: 'Acme' };

  test('substitutes known tokens', () => {
    expect(renderTemplate('Hi {{name}}', customer)).toBe('Hi Jane Doe');
    expect(renderTemplate('Hi {{first_name}}', customer)).toBe('Hi Jane');
    expect(renderTemplate('{{email}} @ {{company}}', customer)).toBe('jane@example.com @ Acme');
  });

  test('falls back gracefully and leaves unknown tokens untouched', () => {
    expect(renderTemplate('Hi {{name}}', {})).toBe('Hi there');
    expect(renderTemplate('Hi {{unknown}}', customer)).toBe('Hi {{unknown}}');
  });
});

describe('unsubscribe token', () => {
  test('signs a verifiable token carrying the customer, workspace and channel', () => {
    const token = signUnsubscribeToken({ customer_id: 'cust1', workspace_id: 'ws1', channel: 'email' });
    const payload = jwt.verify(token, config.jwt.accessSecret);
    expect(payload.purpose).toBe('unsubscribe');
    expect(payload.customer_id).toBe('cust1');
    expect(payload.workspace_id).toBe('ws1');
    expect(payload.channel).toBe('email');
  });

  test('a tampered token fails verification', () => {
    const token = signUnsubscribeToken({ customer_id: 'c', workspace_id: 'w', channel: 'sms' });
    expect(() => jwt.verify(`${token}x`, config.jwt.accessSecret)).toThrow();
  });
});

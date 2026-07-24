/**
 * Trial balance report — Jira 7.x acceptance.
 *
 * Asserts the trial-balance endpoint sums journal entries correctly
 * per account, respects the from/to date filter, lights up the
 * `balanced` flag, hides zero-balance accounts on request, and orders
 * results by account code.
 */
import { closeConnections, resetDb } from './helpers.js';
import { db } from '../src/db/models/index.js';
import { reportService } from '../src/modules/report/report.service.js';
import { postingService } from '../src/modules/accounting/posting/index.js';
import { generateId } from '../src/lib/ids.js';

const { Workspace, User, StoreSettings } = db;

let workspaceId;
let userId;

beforeEach(async () => {
  await resetDb();
  userId = generateId();
  await User.create({
    id: userId,
    email: `tb-${Date.now()}@example.com`,
    password_hash: 'unused',
    name: 'TB Tester',
    email_verified_at: new Date(),
  });
  workspaceId = generateId();
  await Workspace.create({
    id: workspaceId,
    name: 'TB Test Co',
    slug: `tb-${Date.now()}`,
    owner_user_id: userId,
  });
  await StoreSettings.upsert({
    id: generateId(),
    workspace_id: workspaceId,
    gst_registered: true,
  });
});

afterAll(async () => {
  await closeConnections();
});

async function postSale(amount, items = []) {
  return postingService.postInTransaction({
    type: 'sale_completed',
    order: {
      id: generateId(),
      workspace_id: workspaceId,
      subtotal: String(amount),
      discount_amount: '0',
      shipping_amount: '0',
      tax_amount: '0',
      total: String(amount),
    },
    items,
  });
}

describe('reportService — trialBalance', () => {
  test('Empty workspace: zero accounts, balanced=true', async () => {
    const res = await reportService.trialBalance(workspaceId, { basis: 'accrual' });
    expect(res.data.accounts).toEqual([]);
    expect(res.data.total_debit).toBe(0);
    expect(res.data.total_credit).toBe(0);
    expect(res.data.balanced).toBe(true);
  });

  test('Single sale: DR Stripe Clearing + CR Sales+GST appear with correct sides', async () => {
    // $110 GST-inclusive → $100 ex-GST + $10 GST + $110 to Stripe Clearing.
    await postSale(110);

    const res = await reportService.trialBalance(workspaceId, { basis: 'accrual' });
    const byCode = Object.fromEntries(res.data.accounts.map((a) => [a.code, a]));

    expect(byCode['1110'].total_debit).toBe(110); // Stripe Clearing
    expect(byCode['1110'].balance_debit).toBe(110);
    expect(byCode['1110'].balance_credit).toBe(0);
    expect(byCode['1110'].side).toBe('dr');

    expect(byCode['4000'].total_credit).toBe(100); // Sales Income
    expect(byCode['4000'].balance_credit).toBe(100);
    expect(byCode['4000'].side).toBe('cr');

    expect(byCode['2300'].total_credit).toBe(10); // GST Collected
    expect(byCode['2300'].balance_credit).toBe(10);
    expect(byCode['2300'].side).toBe('cr');

    // Trial balance balances.
    expect(res.data.total_debit).toBe(res.data.total_credit);
    expect(res.data.balanced).toBe(true);
  });

  test('Multiple postings sum per account', async () => {
    await postSale(110);
    await postSale(220);
    await postSale(55);
    // Total inclusive $385 → ex-GST $350 + GST $35.
    const res = await reportService.trialBalance(workspaceId, { basis: 'accrual' });
    const byCode = Object.fromEntries(res.data.accounts.map((a) => [a.code, a]));
    expect(byCode['1110'].total_debit).toBe(385);
    expect(byCode['4000'].total_credit).toBe(350);
    expect(byCode['2300'].total_credit).toBe(35);
    expect(res.data.balanced).toBe(true);
  });

  test('Date filter: from/to excludes journals outside the window', async () => {
    // Two sales — backdate one by adjusting the Journal.date directly
    // (postOrderSale uses today; we backdate via raw SQL so the date
    // filter has something to bite into).
    const a = await postSale(110);
    const b = await postSale(220);
    await db.sequelize.query(`UPDATE journals SET date = ? WHERE id = ?`, {
      replacements: ['2025-01-15', a.journal.id],
    });
    await db.sequelize.query(`UPDATE journals SET date = ? WHERE id = ?`, {
      replacements: ['2026-06-10', b.journal.id],
    });

    // Q2 2026 only — should include just the $220 sale.
    const res = await reportService.trialBalance(workspaceId, {
      from: '2026-04-01',
      to: '2026-06-30',
      basis: 'accrual',
    });
    const byCode = Object.fromEntries(res.data.accounts.map((a) => [a.code, a]));
    expect(byCode['1110'].total_debit).toBe(220);
    expect(byCode['4000'].total_credit).toBe(200);
    expect(byCode['2300'].total_credit).toBe(20);
    expect(res.data.balanced).toBe(true);
  });

  test('Accounts ordered by code ascending', async () => {
    await postSale(110);
    const res = await reportService.trialBalance(workspaceId, { basis: 'accrual' });
    const codes = res.data.accounts.map((a) => a.code);
    const sorted = [...codes].sort();
    expect(codes).toEqual(sorted);
  });

  test('hide_zero=true filters accounts with no DR or CR in the period', async () => {
    // The chart-seeder doesn't post entries, just creates rows. We
    // call trial-balance which internally ensures the chart, then we
    // confirm the response only includes accounts that have entries.
    await postSale(110);
    const res = await reportService.trialBalance(workspaceId, {
      basis: 'accrual',
      hide_zero: true,
    });
    // Only the 3 accounts the sale touched: Stripe (1110), Sales (4000), GST (2300).
    expect(res.data.accounts.map((a) => a.code).sort()).toEqual(['1110', '2300', '4000']);
  });

  test('basis is passed through to the response', async () => {
    const res = await reportService.trialBalance(workspaceId, { basis: 'cash' });
    expect(res.data.basis).toBe('cash');
  });
});

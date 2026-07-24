/**
 * Profit & loss report — Jira 7.x acceptance.
 *
 * Asserts the P&L partitions income vs expenses, splits COGS from
 * other operating expenses (the AU presentation), computes the gross-
 * profit line correctly, and yields net_profit = gross_profit −
 * operating_expenses.
 */
import { closeConnections, resetDb } from './helpers.js';
import { db } from '../src/db/models/index.js';
import { reportService } from '../src/modules/report/report.service.js';
import { postingService } from '../src/modules/accounting/posting/index.js';
import { generateId } from '../src/lib/ids.js';

const { Workspace, User, StoreSettings, BusinessSettings } = db;

let workspaceId;
let userId;

beforeEach(async () => {
  await resetDb();
  userId = generateId();
  await User.create({
    id: userId,
    email: `pl-${Date.now()}@example.com`,
    password_hash: 'unused',
    name: 'PL Tester',
    email_verified_at: new Date(),
  });
  workspaceId = generateId();
  await Workspace.create({
    id: workspaceId,
    name: 'PL Test Co',
    slug: `pl-${Date.now()}`,
    owner_user_id: userId,
  });
  await StoreSettings.upsert({
    id: generateId(),
    workspace_id: workspaceId,
    gst_registered: true,
  });
  await BusinessSettings.upsert({
    id: generateId(),
    workspace_id: workspaceId,
    business_name: 'Test Co',
    accounting_basis: 'accrual',
    is_gst_registered: true,
  });
});

afterAll(async () => {
  await closeConnections();
});

async function postSaleWithCogs(amount, cogsPerUnit, qty = 1) {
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
    items: [
      {
        product_id: generateId(),
        qty,
        cost_price_snapshot: String(cogsPerUnit),
      },
    ],
  });
}

async function postExpense(amount) {
  return postingService.postInTransaction({
    type: 'expense_recorded',
    expense: {
      id: generateId(),
      workspace_id: workspaceId,
      total: amount,
      payee: 'Test Vendor',
    },
  });
}

function findBy(arr, code) {
  return arr.find((a) => a.code === code);
}

describe('reportService — profitAndLoss', () => {
  test('Empty workspace: zero everything, net_profit=0', async () => {
    const res = await reportService.profitAndLoss(workspaceId, { basis: 'accrual' });
    expect(res.data.revenue).toEqual([]);
    expect(res.data.cogs).toEqual([]);
    expect(res.data.operating_expenses).toEqual([]);
    expect(res.data.totals).toEqual({ revenue: 0, cogs: 0, operating_expenses: 0 });
    expect(res.data.gross_profit).toBe(0);
    expect(res.data.net_profit).toBe(0);
  });

  test('Sale with COGS: revenue, COGS, and gross profit all populated', async () => {
    // $110 GST-inclusive sale (= $100 ex-GST) with $40 COGS per unit.
    // P&L should show: Revenue 100, COGS 40, Gross 60, OpEx 0, Net 60.
    await postSaleWithCogs(110, 40);

    const res = await reportService.profitAndLoss(workspaceId, {});
    expect(findBy(res.data.revenue, '4000').balance).toBe(100); // Sales Income
    expect(findBy(res.data.cogs, '5000').balance).toBe(40);
    expect(res.data.operating_expenses).toEqual([]);
    expect(res.data.totals.revenue).toBe(100);
    expect(res.data.totals.cogs).toBe(40);
    expect(res.data.gross_profit).toBe(60);
    expect(res.data.totals.operating_expenses).toBe(0);
    expect(res.data.net_profit).toBe(60);
  });

  test('Sale + operating expense: subtracted to net_profit', async () => {
    await postSaleWithCogs(220, 80); // Revenue 200, COGS 80, Gross 120
    await postExpense(110); // Op Expenses 100 (ex-GST)
    const res = await reportService.profitAndLoss(workspaceId, {});
    expect(res.data.totals.revenue).toBe(200);
    expect(res.data.totals.cogs).toBe(80);
    expect(res.data.gross_profit).toBe(120);
    expect(findBy(res.data.operating_expenses, '5100').balance).toBe(100);
    expect(res.data.totals.operating_expenses).toBe(100);
    expect(res.data.net_profit).toBe(20);
  });

  test('Loss: net_profit is negative when expenses exceed revenue', async () => {
    await postExpense(330); // 300 ex-GST → net loss of 300
    const res = await reportService.profitAndLoss(workspaceId, {});
    expect(res.data.totals.revenue).toBe(0);
    expect(res.data.gross_profit).toBe(0);
    expect(res.data.totals.operating_expenses).toBe(300);
    expect(res.data.net_profit).toBe(-300);
  });

  test('Date filter: from/to excludes journals outside the window', async () => {
    const a = await postSaleWithCogs(110, 30);
    const b = await postSaleWithCogs(220, 50);
    await db.sequelize.query(`UPDATE journals SET date = ? WHERE id = ?`, {
      replacements: ['2025-12-15', a.journal.id],
    });
    await db.sequelize.query(`UPDATE journals SET date = ? WHERE id = ?`, {
      replacements: ['2026-05-10', b.journal.id],
    });

    // Q2 2026 only — only the $220 sale should appear.
    const res = await reportService.profitAndLoss(workspaceId, {
      from: '2026-04-01',
      to: '2026-06-30',
    });
    expect(res.data.totals.revenue).toBe(200);
    expect(res.data.totals.cogs).toBe(50);
    expect(res.data.gross_profit).toBe(150);
    expect(res.data.net_profit).toBe(150);
  });

  test('hide_zero defaults to true: an account that nets zero is suppressed', async () => {
    // Equal credit + debit on the same account → net zero.
    // We just confirm the default behaviour returns the typical sale
    // P&L without any 0-balance rows polluting the response.
    await postSaleWithCogs(110, 40);
    const res = await reportService.profitAndLoss(workspaceId, {});
    // Shipping income wasn't touched → should NOT appear in revenue.
    expect(findBy(res.data.revenue, '4100')).toBeUndefined();
  });

  test('basis passes through', async () => {
    const res = await reportService.profitAndLoss(workspaceId, { basis: 'cash' });
    expect(res.data.basis).toBe('cash');
  });
});

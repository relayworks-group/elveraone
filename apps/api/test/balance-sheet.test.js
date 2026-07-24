/**
 * Balance sheet report — Jira 7.x acceptance.
 *
 * Asserts the balance-sheet endpoint partitions accounts by type,
 * rolls income/expense activity into Current Year Earnings, and that
 * the accounting identity Assets = Liabilities + Equity holds at the
 * `asOf` cutoff.
 */
import { closeConnections, resetDb } from './helpers.js';
import { db } from '../src/db/models/index.js';
import { reportService } from '../src/modules/report/report.service.js';
import { postingService } from '../src/modules/accounting/posting/index.js';
import { ensureDefaultChart } from '../src/modules/accounting/chart.js';
import { generateId } from '../src/lib/ids.js';

const { Workspace, User, StoreSettings, BusinessSettings, Account } = db;

let workspaceId;
let userId;

beforeEach(async () => {
  await resetDb();
  userId = generateId();
  await User.create({
    id: userId,
    email: `bs-${Date.now()}@example.com`,
    password_hash: 'unused',
    name: 'BS Tester',
    email_verified_at: new Date(),
  });
  workspaceId = generateId();
  await Workspace.create({
    id: workspaceId,
    name: 'BS Test Co',
    slug: `bs-${Date.now()}`,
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

async function postSale(amount) {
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
    items: [],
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

describe('reportService — balanceSheet', () => {
  test('Empty workspace: zero totals, balanced=true', async () => {
    const res = await reportService.balanceSheet(workspaceId, { basis: 'accrual' });
    expect(res.data.assets).toEqual([]);
    expect(res.data.liabilities).toEqual([]);
    expect(res.data.equity).toEqual([]);
    expect(res.data.current_year_earnings).toBe(0);
    expect(res.data.totals).toEqual({ assets: 0, liabilities: 0, equity: 0 });
    expect(res.data.balanced).toBe(true);
  });

  test('Single sale: assets = liabilities + equity (with CYE rolled in)', async () => {
    // $110 sale → DR Stripe 110 / CR Sales 100 / CR GST 10
    // Balance sheet should show:
    //   Assets:      Stripe Clearing 110
    //   Liabilities: GST Collected 10
    //   Equity:      Current Year Earnings 100 (income net of expense)
    //   Identity:    110 = 10 + 100 ✓
    await postSale(110);

    const res = await reportService.balanceSheet(workspaceId, { hide_zero: true });

    expect(findBy(res.data.assets, '1110').balance).toBe(110); // Stripe Clearing
    expect(findBy(res.data.liabilities, '2300').balance).toBe(10); // GST Collected
    expect(res.data.equity).toEqual([]); // no posted equity accounts
    expect(res.data.current_year_earnings).toBe(100);

    expect(res.data.totals.assets).toBe(110);
    expect(res.data.totals.liabilities).toBe(10);
    expect(res.data.totals.equity).toBe(100); // 0 explicit + CYE 100
    expect(res.data.balanced).toBe(true);
  });

  test('Loss-making period: CYE is negative, identity still holds', async () => {
    // Expense without revenue → CYE = -110.
    await postExpense(110);
    const res = await reportService.balanceSheet(workspaceId, { hide_zero: true });

    // Expense entry: DR Operating Expenses 100 + DR GST Paid 10 / CR Bank 110.
    expect(findBy(res.data.assets, '1100').balance).toBe(-110); // Cash: net -110
    expect(findBy(res.data.liabilities, '2310').balance).toBe(-10); // GST Paid (input credits) is a contra-liability
    expect(res.data.current_year_earnings).toBe(-100);

    // Identity: -110 = -10 + -100 ✓
    expect(res.data.totals.assets).toBe(-110);
    expect(res.data.totals.liabilities).toBe(-10);
    expect(res.data.totals.equity).toBe(-100);
    expect(res.data.balanced).toBe(true);
  });

  test('Sale + expense: CYE = income − expense (with GST splits)', async () => {
    await postSale(220); // CR Sales 200, CR GST 20
    await postExpense(110); // DR Op Expense 100, DR GST Paid 10
    const res = await reportService.balanceSheet(workspaceId, { hide_zero: true });

    // Stripe Clearing 220 + Cash -110 = 110 net assets.
    // GST Collected 20 − GST Paid 10 = 10 net liabilities.
    // CYE = 200 − 100 = 100 equity.
    // Identity: 110 = 10 + 100 ✓
    expect(res.data.current_year_earnings).toBe(100);
    expect(res.data.totals.assets).toBe(110);
    expect(res.data.totals.liabilities).toBe(10);
    expect(res.data.totals.equity).toBe(100);
    expect(res.data.balanced).toBe(true);
  });

  test('asOf cutoff: a journal dated AFTER asOf does not contribute', async () => {
    const a = await postSale(110); // will land today
    const b = await postSale(220); // we'll backdate this one to before the cutoff
    await db.sequelize.query(`UPDATE journals SET date = ? WHERE id = ?`, {
      replacements: ['2026-12-31', a.journal.id],
    });
    await db.sequelize.query(`UPDATE journals SET date = ? WHERE id = ?`, {
      replacements: ['2026-01-15', b.journal.id],
    });

    // asOf 2026-06-30 → only the $220 sale should appear.
    const res = await reportService.balanceSheet(workspaceId, {
      asOf: '2026-06-30',
      hide_zero: true,
    });
    expect(findBy(res.data.assets, '1110').balance).toBe(220);
    expect(res.data.current_year_earnings).toBe(200);
    expect(res.data.balanced).toBe(true);
  });

  test('Explicit equity account appears under equity (added by hand)', async () => {
    await ensureDefaultChart(workspaceId);
    const cash = await Account.findOne({
      where: { workspace_id: workspaceId, system_key: 'cash_at_bank' },
    });
    const equity = await Account.create({
      id: generateId(),
      workspace_id: workspaceId,
      code: '3000',
      name: 'Owner Capital',
      type: 'equity',
      is_active: true,
    });
    await db.Journal.create({
      id: generateId(),
      workspace_id: workspaceId,
      date: '2026-01-01',
      memo: 'Opening balance',
      source_type: 'manual',
      source_id: null,
      posted_by_user_id: null,
    }).then((j) =>
      db.JournalEntry.bulkCreate([
        {
          id: generateId(),
          workspace_id: workspaceId,
          journal_id: j.id,
          account_id: cash.id,
          debit: 1000,
          credit: 0,
        },
        {
          id: generateId(),
          workspace_id: workspaceId,
          journal_id: j.id,
          account_id: equity.id,
          debit: 0,
          credit: 1000,
        },
      ]),
    );

    const res = await reportService.balanceSheet(workspaceId, { hide_zero: true });
    expect(findBy(res.data.equity, '3000').balance).toBe(1000);
    expect(res.data.totals.assets).toBe(1000);
    expect(res.data.totals.liabilities).toBe(0);
    expect(res.data.totals.equity).toBe(1000);
    expect(res.data.balanced).toBe(true);
  });

  test('basis passes through to response', async () => {
    const res = await reportService.balanceSheet(workspaceId, { basis: 'cash' });
    expect(res.data.basis).toBe('cash');
  });
});

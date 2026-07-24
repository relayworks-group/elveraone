/**
 * Cash flow report — Jira 7.x acceptance.
 *
 * Asserts the cash-flow endpoint walks cash account activity in the
 * period, categorises movements by journal source_type, and reconciles
 * inflows - outflows = net change in cash.
 */
import { closeConnections, resetDb } from './helpers.js';
import { db } from '../src/db/models/index.js';
import { reportService } from '../src/modules/report/report.service.js';
import { postingService } from '../src/modules/accounting/posting/index.js';
import { generateId } from '../src/lib/ids.js';

const { Workspace, User, StoreSettings, BusinessSettings, Account } = db;

let workspaceId;
let userId;

beforeEach(async () => {
  await resetDb();
  userId = generateId();
  await User.create({
    id: userId,
    email: `cf-${Date.now()}@example.com`,
    password_hash: 'unused',
    name: 'CF Tester',
    email_verified_at: new Date(),
  });
  workspaceId = generateId();
  await Workspace.create({
    id: workspaceId,
    name: 'CF Test Co',
    slug: `cf-${Date.now()}`,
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

async function postPayrun(gross, payg = 0, superAmount = 0) {
  return postingService.postInTransaction({
    type: 'payrun_processed',
    payrun: {
      id: generateId(),
      workspace_id: workspaceId,
      gross_wages: gross,
      payg_withheld: payg,
      super_amount: superAmount,
    },
  });
}

async function postInvoicePayment(amount) {
  const cash = await Account.findOne({
    where: { workspace_id: workspaceId, system_key: 'cash_at_bank' },
  });
  return postingService.postInTransaction({
    type: 'invoice_paid',
    payment: {
      id: generateId(),
      workspace_id: workspaceId,
      amount: String(amount),
      payment_date: '2026-06-11',
      bank_account_id: cash.id,
    },
    invoice: { id: generateId(), invoice_number: 'INV-X', total: String(amount), gst_total: '0' },
  });
}

function findBy(arr, sourceType) {
  return arr.find((c) => c.source_type === sourceType);
}

describe('reportService — cashFlow', () => {
  test('Empty workspace: zero everything', async () => {
    const res = await reportService.cashFlow(workspaceId, {});
    expect(res.data.categories).toEqual([]);
    expect(res.data.totals).toEqual({ inflows: 0, outflows: 0, net: 0 });
    expect(res.data.cash_accounts.length).toBeGreaterThan(0); // chart seeded
  });

  test('Single sale: $110 inflow on Stripe Clearing, categorised as "order"', async () => {
    await postSale(110);
    const res = await reportService.cashFlow(workspaceId, {});

    const order = findBy(res.data.categories, 'order');
    expect(order.inflow).toBe(110);
    expect(order.outflow).toBe(0);
    expect(order.net).toBe(110);
    expect(order.label).toBe('Sales receipts');

    expect(res.data.totals.inflows).toBe(110);
    expect(res.data.totals.outflows).toBe(0);
    expect(res.data.totals.net).toBe(110);
  });

  test('Sale + expense: inflow and outflow categories both populated', async () => {
    await postSale(110); // +110 Stripe inflow (category: order)
    await postExpense(220); // -220 Bank outflow (category: expense)

    const res = await reportService.cashFlow(workspaceId, {});
    expect(findBy(res.data.categories, 'order').net).toBe(110);
    expect(findBy(res.data.categories, 'expense').net).toBe(-220);
    expect(res.data.totals.inflows).toBe(110);
    expect(res.data.totals.outflows).toBe(220);
    expect(res.data.totals.net).toBe(-110);
  });

  test('Multiple sources netted correctly', async () => {
    await postSale(330); // +330 inflow
    await postSale(55); // +55 inflow → 385 total order
    await postInvoicePayment(500); // +500 invoice_payment
    await postExpense(110); // -110 expense
    await postPayrun(2000, 300); // -1700 payroll (net pay)

    const res = await reportService.cashFlow(workspaceId, {});
    expect(findBy(res.data.categories, 'order').inflow).toBe(385);
    expect(findBy(res.data.categories, 'invoice_payment').inflow).toBe(500);
    expect(findBy(res.data.categories, 'expense').outflow).toBe(110);
    expect(findBy(res.data.categories, 'payroll').outflow).toBe(1700);

    expect(res.data.totals.inflows).toBe(885);
    expect(res.data.totals.outflows).toBe(1810);
    expect(res.data.totals.net).toBe(-925);
  });

  test('Categories sorted: order, invoice_payment, expense, payroll', async () => {
    // Post in reverse to confirm the service ordering wins.
    await postPayrun(1000, 200);
    await postExpense(50);
    await postInvoicePayment(100);
    await postSale(110);

    const res = await reportService.cashFlow(workspaceId, {});
    const types = res.data.categories.map((c) => c.source_type);
    expect(types).toEqual(['order', 'invoice_payment', 'expense', 'payroll']);
  });

  test('Date filter: from/to excludes journals outside the window', async () => {
    const a = await postSale(110);
    const b = await postSale(220);
    await db.sequelize.query(`UPDATE journals SET date = ? WHERE id = ?`, {
      replacements: ['2025-08-15', a.journal.id],
    });
    await db.sequelize.query(`UPDATE journals SET date = ? WHERE id = ?`, {
      replacements: ['2026-05-10', b.journal.id],
    });

    const res = await reportService.cashFlow(workspaceId, {
      from: '2026-01-01',
      to: '2026-12-31',
    });
    expect(findBy(res.data.categories, 'order').inflow).toBe(220);
    expect(res.data.totals.inflows).toBe(220);
  });

  test('cash_accounts lists both Cash at Bank and Stripe Clearing', async () => {
    const res = await reportService.cashFlow(workspaceId, {});
    const keys = res.data.cash_accounts.map((a) => a.system_key).sort();
    expect(keys).toEqual(['cash_at_bank', 'stripe_clearing']);
  });
});

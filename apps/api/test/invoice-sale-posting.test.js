/**
 * Invoice accrual posting (money — CLAUDE.md requires tests).
 *
 * Regression for the negative Accounts Receivable bug: paying an invoice
 * credited AR with no offsetting debit because the invoice sale was never
 * booked at issue. Issue + payment must net AR to zero and recognise revenue.
 */
import { closeConnections, resetDb } from './helpers.js';
import { db } from '../src/db/models/index.js';
import { sequelize } from '../src/db/connection.js';
import { postInvoiceSale, postInvoicePayment } from '../src/modules/accounting/invoice-payment-posting.js';
import { ensureDefaultChart } from '../src/modules/accounting/chart.js';
import { generateId } from '../src/lib/ids.js';

const { Workspace, User, BusinessSettings, JournalEntry } = db;

let workspaceId;

beforeEach(async () => {
  await resetDb();
  const userId = generateId();
  await User.create({
    id: userId,
    email: `inv-${Date.now()}@example.com`,
    password_hash: 'unused',
    name: 'Inv Tester',
    email_verified_at: new Date(),
  });
  workspaceId = generateId();
  await Workspace.create({
    id: workspaceId,
    name: 'Inv Test Co',
    slug: `inv-${Date.now()}`,
    owner_user_id: userId,
  });
  await BusinessSettings.upsert({
    id: generateId(),
    workspace_id: workspaceId,
    business_name: 'Inv Test Co',
    accounting_basis: 'accrual',
    is_gst_registered: true,
  });
});

afterAll(closeConnections);

const round2 = (n) => Math.round(n * 100) / 100;

async function accountBalance(systemKey) {
  const accounts = await ensureDefaultChart(workspaceId);
  const acc = accounts.get(systemKey);
  const entries = await JournalEntry.findAll({
    where: { workspace_id: workspaceId, account_id: acc.id },
    raw: true,
  });
  return round2(entries.reduce((s, e) => s + Number(e.debit) - Number(e.credit), 0));
}

test('issued invoice books AR; payment settles it — AR nets to zero, revenue recognised', async () => {
  const invoice = {
    id: generateId(),
    workspace_id: workspaceId,
    invoice_number: 'INV-0001',
    subtotal: 100,
    gst_total: 10,
    total: 110,
    issue_date: '2026-06-17',
  };
  const accounts = await ensureDefaultChart(workspaceId);
  const bankId = accounts.get('cash_at_bank').id;

  // Issue: DR AR 110, CR Sales 100, CR GST 10
  await sequelize.transaction((t) => postInvoiceSale(invoice, { transaction: t }));
  expect(await accountBalance('accounts_receivable')).toBe(110);
  expect(await accountBalance('sales_income')).toBe(-100); // credit balance
  expect(await accountBalance('gst_collected')).toBe(-10);

  // Pay in full: DR Bank 110, CR AR 110
  const payment = {
    id: generateId(),
    workspace_id: workspaceId,
    amount: 110,
    payment_date: '2026-06-17',
    bank_account_id: bankId,
  };
  await sequelize.transaction((t) => postInvoicePayment(payment, invoice, { transaction: t }));

  expect(await accountBalance('accounts_receivable')).toBe(0); // settled, NOT -110
  expect(await accountBalance('cash_at_bank')).toBe(110);
  expect(await accountBalance('sales_income')).toBe(-100); // revenue stays recognised
});

test('postInvoiceSale is idempotent — calling twice posts the receivable once', async () => {
  const invoice = {
    id: generateId(),
    workspace_id: workspaceId,
    invoice_number: 'INV-0002',
    subtotal: 100,
    gst_total: 10,
    total: 110,
    issue_date: '2026-06-17',
  };
  await sequelize.transaction((t) => postInvoiceSale(invoice, { transaction: t }));
  const second = await sequelize.transaction((t) => postInvoiceSale(invoice, { transaction: t }));
  expect(second.replayed).toBe(true);
  expect(await accountBalance('accounts_receivable')).toBe(110); // not doubled
});

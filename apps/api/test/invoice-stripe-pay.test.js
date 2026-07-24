/**
 * Invoice "Pay now" → Stripe webhook recording (money — CLAUDE.md requires
 * tests). A Stripe-paid invoice books DR Stripe Clearing / CR AR, nets AR to
 * zero, flips to paid, and is idempotent on the payment_intent.
 */
import { closeConnections, resetDb } from './helpers.js';
import { db } from '../src/db/models/index.js';
import { sequelize } from '../src/db/connection.js';
import { invoiceService } from '../src/modules/invoice/invoice.service.js';
import { ensureDefaultChart } from '../src/modules/accounting/chart.js';
import { generateId } from '../src/lib/ids.js';

const { Workspace, User, BusinessSettings, JournalEntry, Invoice } = db;

let workspaceId;

beforeEach(async () => {
  await resetDb();
  await sequelize.query('DELETE FROM invoice_items');
  await sequelize.query('DELETE FROM invoices');
  const userId = generateId();
  await User.create({
    id: userId,
    email: `isp-${Date.now()}@example.com`,
    password_hash: 'unused',
    name: 'ISP Tester',
    email_verified_at: new Date(),
  });
  workspaceId = generateId();
  await Workspace.create({
    id: workspaceId,
    name: 'ISP Co',
    slug: `isp-${Date.now()}`,
    owner_user_id: userId,
  });
  await BusinessSettings.upsert({
    id: generateId(),
    workspace_id: workspaceId,
    business_name: 'ISP Co',
    accounting_basis: 'accrual',
    is_gst_registered: true,
  });
});

afterAll(closeConnections);

const round2 = (n) => Math.round(n * 100) / 100;

async function balance(systemKey) {
  const accounts = await ensureDefaultChart(workspaceId);
  const acc = accounts.get(systemKey);
  const entries = await JournalEntry.findAll({
    where: { workspace_id: workspaceId, account_id: acc.id },
    raw: true,
  });
  return round2(entries.reduce((s, e) => s + Number(e.debit) - Number(e.credit), 0));
}

test('stripe payment settles the invoice: AR→0, Stripe Clearing debited, paid; idempotent', async () => {
  const inv = await invoiceService.create(workspaceId, {
    customer_name: 'Acme Pty Ltd',
    issue_date: '2026-06-17',
    items: [{ description: 'Consulting', quantity: 1, rate: 100, gst_status: 'gst' }],
  });
  expect(Number(inv.total)).toBe(110); // 100 + 10% GST

  const r1 = await invoiceService.recordStripePayment(workspaceId, inv.id, {
    amount: 110,
    paymentIntentId: 'pi_test_1',
  });
  expect(r1.status).toBe('paid');

  expect(await balance('accounts_receivable')).toBe(0); // settled, not negative
  expect(await balance('stripe_clearing')).toBe(110);
  expect(await balance('sales_income')).toBe(-100); // revenue recognised
  expect(await balance('gst_collected')).toBe(-10);

  const fresh = await Invoice.findByPk(inv.id);
  expect(fresh.status).toBe('paid');
  expect(Number(fresh.paid_amount)).toBe(110);

  // Redelivered webhook with the same payment_intent must not double-record.
  const r2 = await invoiceService.recordStripePayment(workspaceId, inv.id, {
    amount: 110,
    paymentIntentId: 'pi_test_1',
  });
  expect(r2.skipped).toBe('duplicate');
  expect(await balance('stripe_clearing')).toBe(110);
});

test('getByPayToken exposes a payable summary; createPaySession gated on Connect', async () => {
  const inv = await invoiceService.create(workspaceId, {
    customer_name: 'Acme',
    issue_date: '2026-06-17',
    items: [{ description: 'X', quantity: 1, rate: 50, gst_status: 'gst' }],
  });
  const row = await Invoice.findByPk(inv.id);
  const summary = await invoiceService.getByPayToken(row.pay_token);
  expect(summary.invoice_number).toBe(inv.invoice_number);
  expect(summary.balance).toBe(55);
  expect(summary.payable).toBe(true);

  // No Connect account on the workspace → payment is gated, not a crash.
  await expect(invoiceService.createPaySession(row.pay_token, 'idem-1')).rejects.toMatchObject({
    details: { reason: 'payments_not_enabled' },
  });
});

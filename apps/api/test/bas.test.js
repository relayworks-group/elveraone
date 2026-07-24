/**
 * BAS report — Jira 7.x acceptance.
 *
 * Asserts the BAS endpoint sums GST collected/paid + W1/W2 wages
 * labels correctly, computes net GST, and refuses to run for a
 * workspace that isn't GST-registered.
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
    email: `bas-${Date.now()}@example.com`,
    password_hash: 'unused',
    name: 'BAS Tester',
    email_verified_at: new Date(),
  });
  workspaceId = generateId();
  await Workspace.create({
    id: workspaceId,
    name: 'BAS Test Co',
    slug: `bas-${Date.now()}`,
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

async function setBusinessSettings({ basis = 'accrual', gst = true } = {}) {
  await BusinessSettings.upsert({
    id: generateId(),
    workspace_id: workspaceId,
    business_name: 'Test Co',
    accounting_basis: basis,
    is_gst_registered: gst,
  });
}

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
      payee: 'Vendor',
    },
  });
}

async function postPayrun(gross, payg, superAmount = 0) {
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

describe('reportService — bas', () => {
  test('Not GST-registered: refuses with a clear ValidationError', async () => {
    await setBusinessSettings({ gst: false });
    await expect(reportService.bas(workspaceId, {})).rejects.toThrow(
      /BAS is only available for GST-registered/,
    );
  });

  test('Empty workspace: zero labels, balanced', async () => {
    await setBusinessSettings({ gst: true });
    const res = await reportService.bas(workspaceId, {});
    expect(res.data.labels['1A'].amount).toBe(0);
    expect(res.data.labels['1B'].amount).toBe(0);
    expect(res.data.labels.W1.amount).toBe(0);
    expect(res.data.labels.W2.amount).toBe(0);
    expect(res.data.labels.G1.amount).toBe(0);
    expect(res.data.net_gst).toBe(0);
    expect(res.data.total_owed).toBe(0);
    expect(res.data.total_refund).toBe(0);
  });

  test('Sale + expense: GST collected and GST paid land on 1A / 1B', async () => {
    await setBusinessSettings({ gst: true });
    await postSale(110); // CR sales 100, CR GST collected 10
    await postExpense(220); // DR op expense 200, DR GST paid 20

    const res = await reportService.bas(workspaceId, {});
    // 1A = GST collected = 10
    expect(res.data.labels['1A'].amount).toBe(10);
    // 1B = GST paid (input credits) = 20
    expect(res.data.labels['1B'].amount).toBe(20);
    // G1 = sales ex-GST + GST collected = 100 + 10 = 110
    expect(res.data.labels.G1.amount).toBe(110);
    // Net GST = 10 - 20 = -10 → refund due
    expect(res.data.net_gst).toBe(-10);
    expect(res.data.total_owed).toBe(0);
    expect(res.data.total_refund).toBe(10);
  });

  test('Payrun populates W1 (gross) and W2 (PAYG)', async () => {
    await setBusinessSettings({ gst: true });
    await postPayrun(5000, 800, 575); // gross 5000, PAYG 800, super 575
    const res = await reportService.bas(workspaceId, {});
    expect(res.data.labels.W1.amount).toBe(5000);
    expect(res.data.labels.W2.amount).toBe(800);
    // No sales / no expenses → net GST is 0 → owed = W2 alone.
    expect(res.data.net_gst).toBe(0);
    expect(res.data.total_owed).toBe(800);
  });

  test('GST owed scenario: more collected than paid', async () => {
    await setBusinessSettings({ gst: true });
    await postSale(2200); // CR sales 2000, CR GST 200
    await postExpense(110); // DR op expense 100, DR GST paid 10
    await postPayrun(3000, 500);

    const res = await reportService.bas(workspaceId, {});
    expect(res.data.labels['1A'].amount).toBe(200);
    expect(res.data.labels['1B'].amount).toBe(10);
    expect(res.data.labels.G1.amount).toBe(2200); // 2000 + 200 GST
    expect(res.data.labels.W1.amount).toBe(3000);
    expect(res.data.labels.W2.amount).toBe(500);
    expect(res.data.net_gst).toBe(190); // owe ATO
    // Total owed = net GST (190) + PAYG withheld (500) = 690.
    expect(res.data.total_owed).toBe(690);
    expect(res.data.total_refund).toBe(0);
  });

  test('Period filter: from/to limits to the quarter', async () => {
    await setBusinessSettings({ gst: true });
    const a = await postSale(110); // backdate to 2025
    const b = await postSale(220); // keep in 2026
    await db.sequelize.query(`UPDATE journals SET date = ? WHERE id = ?`, {
      replacements: ['2025-12-15', a.journal.id],
    });
    await db.sequelize.query(`UPDATE journals SET date = ? WHERE id = ?`, {
      replacements: ['2026-05-10', b.journal.id],
    });
    const res = await reportService.bas(workspaceId, {
      from: '2026-04-01',
      to: '2026-06-30',
    });
    // Only the $220 sale → $200 ex-GST + $20 GST.
    expect(res.data.labels['1A'].amount).toBe(20);
    expect(res.data.labels.G1.amount).toBe(220);
    expect(res.data.net_gst).toBe(20);
  });

  test('basis is passed through to the response', async () => {
    await setBusinessSettings({ gst: true, basis: 'cash' });
    const res = await reportService.bas(workspaceId, { basis: 'cash' });
    expect(res.data.basis).toBe('cash');
  });
});

/**
 * POS sale endpoint (Jira 8.1) — money code, tested deeply.
 *
 * A POS sale must atomically create an Order + a paid Invoice + balanced
 * journal entries. These tests assert: correct GST-inclusive split, the money
 * lands in the right asset account per payment method, double-entry balances
 * (and AR nets to zero on accrual), cash-basis recognises income at payment,
 * stock decrements, idempotent replay never double-charges, and a failure
 * (out of stock) rolls the whole sale back.
 */
import { db } from '../src/db/models/index.js';
import { ensureDefaultChart } from '../src/modules/accounting/chart.js';
import { closeConnections, resetDb, createUser, createWorkspace } from './helpers.js';

const { Product, Order, Invoice, JournalEntry } = db;

beforeEach(resetDb);
afterAll(closeConnections);

const round2 = (n) => Math.round(n * 100) / 100;

function h(ws, key) {
  return { 'X-Workspace-Id': ws.id, 'Idempotency-Key': key };
}

let keySeq = 0;
function idemKey() {
  keySeq += 1;
  return `pos-test-${Date.now()}-${keySeq}`;
}

async function makeProduct(ws, overrides = {}) {
  return Product.create({
    workspace_id: ws.id,
    name: 'Test Product',
    price: 22.0,
    track_inventory: false,
    visible_pos: true,
    ...overrides,
  });
}

// Sum(debit) − Sum(credit) across a single account: DR-positive balance.
async function accountBalance(ws, systemKey) {
  const accounts = await ensureDefaultChart(ws.id);
  const acc = accounts.get(systemKey);
  const entries = await JournalEntry.findAll({
    where: { workspace_id: ws.id, account_id: acc.id },
    raw: true,
  });
  return round2(entries.reduce((s, e) => s + Number(e.debit) - Number(e.credit), 0));
}

// The whole ledger must balance: total debits === total credits.
async function ledgerBalances(ws) {
  const entries = await JournalEntry.findAll({ where: { workspace_id: ws.id }, raw: true });
  const dr = round2(entries.reduce((s, e) => s + Number(e.debit), 0));
  const cr = round2(entries.reduce((s, e) => s + Number(e.credit), 0));
  return { dr, cr, balanced: dr === cr };
}

async function setup(overrides = {}) {
  const { agent } = await createUser();
  const ws = await createWorkspace(agent, overrides);
  return { agent, ws };
}

describe('POS sale — accrual, GST-registered', () => {
  test('card sale: order + paid invoice + balanced journals; money to Stripe clearing; GST split; AR nets to zero', async () => {
    const { agent, ws } = await setup();
    const product = await makeProduct(ws, { price: 22.0, track_inventory: true, stock_quantity: 10 });

    const res = await agent
      .post('/v1/pos/sales')
      .set(h(ws, idemKey()))
      .send({ lines: [{ product_id: product.id, quantity: 2 }], payment_method: 'card' })
      .expect(201);

    // Response shape: 22.00 × 2 = 44.00 incl. GST → ex 40.00, GST 4.00.
    expect(res.body.data.order.channel).toBe('pos');
    expect(res.body.data.order.status).toBe('paid');
    expect(res.body.data.order.total).toBe(44);
    expect(res.body.data.order.tax_amount).toBe(4);
    expect(res.body.data.invoice.status).toBe('paid');
    expect(res.body.data.invoice.subtotal).toBe(40);
    expect(res.body.data.invoice.gst_total).toBe(4);
    expect(res.body.data.invoice.total).toBe(44);
    expect(res.body.data.invoice.paid_amount).toBe(44);
    expect(res.body.data.payment.method).toBe('card');

    // Ledger balances and hits the right accounts.
    const ledger = await ledgerBalances(ws);
    expect(ledger.balanced).toBe(true);
    expect(await accountBalance(ws, 'stripe_clearing')).toBe(44); // card → clearing
    expect(await accountBalance(ws, 'cash_at_bank')).toBe(0);
    expect(await accountBalance(ws, 'sales_income')).toBe(-40); // credit
    expect(await accountBalance(ws, 'gst_collected')).toBe(-4);
    expect(await accountBalance(ws, 'accounts_receivable')).toBe(0); // booked then settled

    // Stock decremented atomically.
    await product.reload();
    expect(product.stock_quantity).toBe(8);

    // Exactly one order + one invoice linked to it.
    const orders = await Order.findAll({ where: { workspace_id: ws.id } });
    expect(orders).toHaveLength(1);
    const inv = await Invoice.findOne({ where: { workspace_id: ws.id, order_id: orders[0].id } });
    expect(inv).not.toBeNull();
  });

  test('cash sale: money lands in Cash at Bank, not Stripe clearing', async () => {
    const { agent, ws } = await setup();
    const product = await makeProduct(ws, { price: 11.0 });

    await agent
      .post('/v1/pos/sales')
      .set(h(ws, idemKey()))
      .send({ lines: [{ product_id: product.id, quantity: 1 }], payment_method: 'cash' })
      .expect(201);

    expect(await accountBalance(ws, 'cash_at_bank')).toBe(11);
    expect(await accountBalance(ws, 'stripe_clearing')).toBe(0);
    expect((await ledgerBalances(ws)).balanced).toBe(true);
  });

  test('ad-hoc counter item (no product): operator price, no stock, journals balance', async () => {
    const { agent, ws } = await setup();
    const res = await agent
      .post('/v1/pos/sales')
      .set(h(ws, idemKey()))
      .send({ lines: [{ name: 'Flat White', unit_price: 5.0, quantity: 1 }], payment_method: 'cash' })
      .expect(201);

    // 5.00 incl → ex 4.55, GST 0.45.
    expect(res.body.data.invoice.gst_total).toBe(0.45);
    expect(res.body.data.invoice.subtotal).toBe(4.55);
    expect(res.body.data.order.total).toBe(5);
    expect(await accountBalance(ws, 'cash_at_bank')).toBe(5);
    expect((await ledgerBalances(ws)).balanced).toBe(true);
  });

  test('mixed cart (product + ad-hoc) totals and balances', async () => {
    const { agent, ws } = await setup();
    const product = await makeProduct(ws, { price: 22.0 });
    const res = await agent
      .post('/v1/pos/sales')
      .set(h(ws, idemKey()))
      .send({
        lines: [
          { product_id: product.id, quantity: 1 },
          { name: 'Croissant', unit_price: 6.0, quantity: 2 },
        ],
        payment_method: 'card',
      })
      .expect(201);
    // 22.00 + 12.00 = 34.00 incl.
    expect(res.body.data.order.total).toBe(34);
    expect(await accountBalance(ws, 'stripe_clearing')).toBe(34);
    expect((await ledgerBalances(ws)).balanced).toBe(true);
  });
});

describe('POS sale — variations', () => {
  test('GST-free workspace charges no GST', async () => {
    const { agent, ws } = await setup({ is_gst_registered: false });
    const product = await makeProduct(ws, { price: 20.0 });
    const res = await agent
      .post('/v1/pos/sales')
      .set(h(ws, idemKey()))
      .send({ lines: [{ product_id: product.id, quantity: 1 }], payment_method: 'cash' })
      .expect(201);
    expect(res.body.data.invoice.gst_total).toBe(0);
    expect(res.body.data.invoice.subtotal).toBe(20);
    expect(res.body.data.order.total).toBe(20);
    expect(await accountBalance(ws, 'gst_collected')).toBe(0);
    expect((await ledgerBalances(ws)).balanced).toBe(true);
  });

  test('cash-basis workspace recognises income at payment; AR untouched', async () => {
    const { agent, ws } = await setup({ accounting_basis: 'cash' });
    const product = await makeProduct(ws, { price: 22.0 });
    await agent
      .post('/v1/pos/sales')
      .set(h(ws, idemKey()))
      .send({ lines: [{ product_id: product.id, quantity: 1 }], payment_method: 'card' })
      .expect(201);
    expect(await accountBalance(ws, 'stripe_clearing')).toBe(22);
    expect(await accountBalance(ws, 'sales_income')).toBe(-20);
    expect(await accountBalance(ws, 'gst_collected')).toBe(-2);
    expect(await accountBalance(ws, 'accounts_receivable')).toBe(0); // never used on cash basis
    expect((await ledgerBalances(ws)).balanced).toBe(true);
  });
});

describe('POS sale — tips', () => {
  test('tip is booked to Tips Payable (GST-free); goods revenue unaffected', async () => {
    const { agent, ws } = await setup();
    const product = await makeProduct(ws, { price: 22.0 });
    const res = await agent
      .post('/v1/pos/sales')
      .set(h(ws, idemKey()))
      .send({ lines: [{ product_id: product.id, quantity: 1 }], payment_method: 'card', tip_amount: 3 })
      .expect(201);
    expect(res.body.data.order.tip_amount).toBe(3);

    // Goods: 22 incl → sales 20, GST 2. Tip 3 sits in Tips Payable.
    expect(await accountBalance(ws, 'sales_income')).toBe(-20);
    expect(await accountBalance(ws, 'gst_collected')).toBe(-2);
    expect(await accountBalance(ws, 'tips_payable')).toBe(-3); // owed to staff
    expect(await accountBalance(ws, 'stripe_clearing')).toBe(25); // 22 goods + 3 tip
    expect((await ledgerBalances(ws)).balanced).toBe(true);
  });
});

describe('POS sale — receipt email', () => {
  test('emails the receipt to the supplied address and reports it back', async () => {
    const { agent, ws } = await setup();
    const product = await makeProduct(ws, { price: 22.0 });
    const res = await agent
      .post('/v1/pos/sales')
      .set(h(ws, idemKey()))
      .send({
        lines: [{ product_id: product.id, quantity: 1 }],
        payment_method: 'card',
        receipt_email: 'Buyer@Example.com',
      })
      .expect(201);
    expect(res.body.data.receipt_email).toBe('buyer@example.com'); // normalised by the schema
  });

  test('a walk-in with no address gets no receipt, and the sale still completes', async () => {
    const { agent, ws } = await setup();
    const product = await makeProduct(ws, { price: 22.0 });
    const res = await agent
      .post('/v1/pos/sales')
      .set(h(ws, idemKey()))
      .send({ lines: [{ product_id: product.id, quantity: 1 }], payment_method: 'cash' })
      .expect(201);
    expect(res.body.data.receipt_email).toBeNull();
    expect(res.body.data.order.status).toBe('paid');
  });

  test('a malformed address is rejected before any money moves', async () => {
    const { agent, ws } = await setup();
    const product = await makeProduct(ws, { price: 22.0 });
    await agent
      .post('/v1/pos/sales')
      .set(h(ws, idemKey()))
      .send({
        lines: [{ product_id: product.id, quantity: 1 }],
        payment_method: 'card',
        receipt_email: 'not-an-email',
      })
      .expect(422);
    expect(await Order.count({ where: { workspace_id: ws.id } })).toBe(0);
  });
});

describe('POS sales history', () => {
  test('lists POS sales with lines, receipt number, method and totals', async () => {
    const { agent, ws } = await setup();
    const product = await makeProduct(ws, { price: 10.0 });
    await agent
      .post('/v1/pos/sales')
      .set(h(ws, idemKey()))
      .send({ lines: [{ product_id: product.id, quantity: 2 }], payment_method: 'cash', tip_amount: 1 })
      .expect(201);
    await agent
      .post('/v1/pos/sales')
      .set(h(ws, idemKey()))
      .send({ lines: [{ name: 'Flat White', unit_price: 5, quantity: 1 }], payment_method: 'card' })
      .expect(201);

    const list = await agent.get('/v1/pos/sales').set('X-Workspace-Id', ws.id).expect(200);
    expect(list.body.data).toHaveLength(2);
    const cash = list.body.data.find((s) => s.method === 'cash');
    expect(cash.number).toMatch(/^INV-/);
    expect(cash.total).toBe(21); // 20 goods + 1 tip
    expect(cash.tip).toBe(1);
    expect(cash.lines[0].qty).toBe(2);

    // Method filter.
    const cardOnly = await agent.get('/v1/pos/sales?method=card').set('X-Workspace-Id', ws.id).expect(200);
    expect(cardOnly.body.data.every((s) => s.method === 'card')).toBe(true);
  });

  test('sales history is workspace-isolated', async () => {
    const { agent, ws } = await setup();
    const { agent: agentB, ws: wsB } = await setup();
    const product = await makeProduct(ws, { price: 10.0 });
    await agent
      .post('/v1/pos/sales')
      .set(h(ws, idemKey()))
      .send({ lines: [{ product_id: product.id, quantity: 1 }], payment_method: 'cash' })
      .expect(201);
    const other = await agentB.get('/v1/pos/sales').set('X-Workspace-Id', wsB.id).expect(200);
    expect(other.body.data).toHaveLength(0);
  });
});

describe('POS sale — safety', () => {
  test('idempotent: same key never double-charges', async () => {
    const { agent, ws } = await setup();
    const product = await makeProduct(ws, { price: 10.0, track_inventory: true, stock_quantity: 5 });
    const key = idemKey();
    const body = { lines: [{ product_id: product.id, quantity: 1 }], payment_method: 'card' };

    const first = await agent.post('/v1/pos/sales').set(h(ws, key)).send(body).expect(201);
    const second = await agent.post('/v1/pos/sales').set(h(ws, key)).send(body).expect(201);

    expect(second.body.data.order.id).toBe(first.body.data.order.id);
    expect(await Order.count({ where: { workspace_id: ws.id } })).toBe(1);
    expect(await accountBalance(ws, 'stripe_clearing')).toBe(10); // not 20
    await product.reload();
    expect(product.stock_quantity).toBe(4); // decremented once
  });

  test('out of stock rolls the whole sale back — no order, no journals', async () => {
    const { agent, ws } = await setup();
    const product = await makeProduct(ws, { price: 10.0, track_inventory: true, stock_quantity: 1 });
    await agent
      .post('/v1/pos/sales')
      .set(h(ws, idemKey()))
      .send({ lines: [{ product_id: product.id, quantity: 5 }], payment_method: 'card' })
      .expect(422);
    expect(await Order.count({ where: { workspace_id: ws.id } })).toBe(0);
    expect(await JournalEntry.count({ where: { workspace_id: ws.id } })).toBe(0);
    await product.reload();
    expect(product.stock_quantity).toBe(1); // untouched
  });

  test('a product from another workspace cannot be sold', async () => {
    const { agent, ws } = await setup();
    const { ws: wsB } = await setup();
    const foreign = await makeProduct(wsB, { price: 10.0 });
    await agent
      .post('/v1/pos/sales')
      .set(h(ws, idemKey()))
      .send({ lines: [{ product_id: foreign.id, quantity: 1 }], payment_method: 'cash' })
      .expect(422);
    expect(await Order.count({ where: { workspace_id: ws.id } })).toBe(0);
  });

  test('missing Idempotency-Key is rejected (400)', async () => {
    const { agent, ws } = await setup();
    const product = await makeProduct(ws, { price: 10.0 });
    await agent
      .post('/v1/pos/sales')
      .set({ 'X-Workspace-Id': ws.id })
      .send({ lines: [{ product_id: product.id, quantity: 1 }], payment_method: 'cash' })
      .expect(400);
  });

  test('customer-attached sale refreshes cached lifetime stats (total_spent, orders_count)', async () => {
    const { agent, ws } = await setup();
    const product = await makeProduct(ws, { price: 22.0 });

    const customerRes = await agent
      .post('/v1/customers')
      .set({ 'X-Workspace-Id': ws.id })
      .send({ name: 'Regular Rita', email: 'rita@example.com' })
      .expect(201);
    const customerId = customerRes.body.data.id;

    await agent
      .post('/v1/pos/sales')
      .set(h(ws, idemKey()))
      .send({ lines: [{ product_id: product.id, quantity: 2 }], payment_method: 'cash', customer_id: customerId })
      .expect(201);

    // A POS order is born `paid`, so it must count toward the cached stats
    // immediately (same behaviour as the Stripe order-paid webhook).
    const after = await agent.get(`/v1/customers/${customerId}`).set({ 'X-Workspace-Id': ws.id }).expect(200);
    expect(after.body.data.orders_count).toBe(1);
    expect(Number(after.body.data.total_spent)).toBe(44);
    expect(after.body.data.last_order_at).toBeTruthy();

    // Second sale accumulates.
    await agent
      .post('/v1/pos/sales')
      .set(h(ws, idemKey()))
      .send({ lines: [{ product_id: product.id, quantity: 1 }], payment_method: 'card', customer_id: customerId })
      .expect(201);
    const again = await agent.get(`/v1/customers/${customerId}`).set({ 'X-Workspace-Id': ws.id }).expect(200);
    expect(again.body.data.orders_count).toBe(2);
    expect(Number(again.body.data.total_spent)).toBe(66);
  });

  test('getSale reads a POS sale back; another workspace gets 404', async () => {
    const { agent, ws } = await setup();
    const { agent: agentB, ws: wsB } = await setup();
    const product = await makeProduct(ws, { price: 10.0 });
    const created = await agent
      .post('/v1/pos/sales')
      .set(h(ws, idemKey()))
      .send({ lines: [{ product_id: product.id, quantity: 1 }], payment_method: 'cash' })
      .expect(201);
    const orderId = created.body.data.order.id;

    const got = await agent.get(`/v1/pos/sales/${orderId}`).set('X-Workspace-Id', ws.id).expect(200);
    expect(got.body.data.invoice.total).toBe(10);

    await agentB.get(`/v1/pos/sales/${orderId}`).set('X-Workspace-Id', wsB.id).expect(404);
  });
});

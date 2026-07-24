/**
 * Receive a purchase order (Jira 8.5) — money code.
 *
 * Receiving must atomically increment stock, maintain the product's weighted-
 * average cost, advance the line's received quantity + PO status, and post a
 * balanced goods-receipt journal (DR Inventory / DR GST Paid / CR Accounts
 * Payable). Partial receipts, over-receive guards and idempotent bounds tested.
 */
import { db } from '../src/db/models/index.js';
import { ensureDefaultChart } from '../src/modules/accounting/chart.js';
import { closeConnections, resetDb, createUser, createWorkspace } from './helpers.js';

const { Product, JournalEntry } = db;

async function resetAll() {
  await db.sequelize.query('DELETE FROM purchase_order_items');
  await db.sequelize.query('DELETE FROM purchase_orders');
  await resetDb();
}

beforeEach(resetAll);
afterAll(closeConnections);

const round2 = (n) => Math.round(n * 100) / 100;

function h(ws) {
  return { 'X-Workspace-Id': ws.id };
}

async function setup(overrides = {}) {
  const { agent } = await createUser();
  const ws = await createWorkspace(agent, overrides);
  return { agent, ws };
}

async function accountBalance(ws, systemKey) {
  const accounts = await ensureDefaultChart(ws.id);
  const acc = accounts.get(systemKey);
  const entries = await JournalEntry.findAll({
    where: { workspace_id: ws.id, account_id: acc.id },
    raw: true,
  });
  return round2(entries.reduce((s, e) => s + Number(e.debit) - Number(e.credit), 0));
}

async function ledgerBalances(ws) {
  const entries = await JournalEntry.findAll({ where: { workspace_id: ws.id }, raw: true });
  const dr = round2(entries.reduce((s, e) => s + Number(e.debit), 0));
  const cr = round2(entries.reduce((s, e) => s + Number(e.credit), 0));
  return { balanced: dr === cr };
}

async function createPO(agent, ws, lines, extra = {}) {
  const res = await agent
    .post('/v1/purchase-orders')
    .set(h(ws))
    .send({ supplier_name: 'Acme', order_date: '2026-06-01', lines, ...extra })
    .expect(201);
  return res.body.data;
}

describe('receive all', () => {
  test('increments stock, sets average cost, posts DR Inventory + GST / CR AP; status received', async () => {
    const { agent, ws } = await setup();
    const po = await createPO(agent, ws, [{ name: 'Beans 5kg', quantity: 10, unit_cost: 60 }]);
    const productId = po.items[0].product_id;

    const res = await agent.post(`/v1/purchase-orders/${po.id}/receive`).set(h(ws)).send({}).expect(200);
    expect(res.body.data.status).toBe('received');
    expect(res.body.data.received_at).toBeTruthy();
    expect(res.body.data.items[0].received_qty).toBe(10);

    // New product: stock 0 → 10, average cost = unit cost 60.
    const product = await Product.findByPk(productId);
    expect(product.stock_quantity).toBe(10);
    expect(Number(product.average_cost)).toBe(60);

    // Journal: 10 × 60 = 600 ex-GST, +60 GST, CR AP 660.
    expect(await accountBalance(ws, 'inventory')).toBe(600);
    expect(await accountBalance(ws, 'gst_paid')).toBe(60);
    expect(await accountBalance(ws, 'accounts_payable')).toBe(-660);
    expect((await ledgerBalances(ws)).balanced).toBe(true);
  });

  test('non-registered workspace: no GST, AP = cost only', async () => {
    const { agent, ws } = await setup({ is_gst_registered: false });
    const po = await createPO(agent, ws, [{ name: 'Widget', quantity: 4, unit_cost: 25 }]);
    await agent.post(`/v1/purchase-orders/${po.id}/receive`).set(h(ws)).send({}).expect(200);
    expect(await accountBalance(ws, 'inventory')).toBe(100);
    expect(await accountBalance(ws, 'gst_paid')).toBe(0);
    expect(await accountBalance(ws, 'accounts_payable')).toBe(-100);
    expect((await ledgerBalances(ws)).balanced).toBe(true);
  });

  test('weighted-average cost blends existing stock with the receipt', async () => {
    const { agent, ws } = await setup();
    // Existing product: 10 units @ avg $4.
    const product = await Product.create({
      workspace_id: ws.id,
      name: 'Cups',
      price: 10,
      track_inventory: true,
      stock_quantity: 10,
      average_cost: 4,
    });
    const po = await createPO(agent, ws, [{ product_id: product.id, quantity: 10, unit_cost: 6 }]);
    await agent.post(`/v1/purchase-orders/${po.id}/receive`).set(h(ws)).send({}).expect(200);

    await product.reload();
    // (10×4 + 10×6) / 20 = 5.00; stock 20.
    expect(product.stock_quantity).toBe(20);
    expect(Number(product.average_cost)).toBe(5);
  });
});

describe('partial receive', () => {
  test('receive part of a line → status partial; a second receipt completes it', async () => {
    const { agent, ws } = await setup();
    const po = await createPO(agent, ws, [{ name: 'Beans', quantity: 10, unit_cost: 50 }]);
    const itemId = po.items[0].id;
    const productId = po.items[0].product_id;

    const first = await agent
      .post(`/v1/purchase-orders/${po.id}/receive`)
      .set(h(ws))
      .send({ lines: [{ item_id: itemId, quantity: 4 }] })
      .expect(200);
    expect(first.body.data.status).toBe('partial');
    expect(first.body.data.items[0].received_qty).toBe(4);
    expect((await Product.findByPk(productId)).stock_quantity).toBe(4);

    const second = await agent
      .post(`/v1/purchase-orders/${po.id}/receive`)
      .set(h(ws))
      .send({ lines: [{ item_id: itemId, quantity: 6 }] })
      .expect(200);
    expect(second.body.data.status).toBe('received');
    expect((await Product.findByPk(productId)).stock_quantity).toBe(10);

    // Two distinct receipt journals, ledger balances.
    expect((await ledgerBalances(ws)).balanced).toBe(true);
    expect(await accountBalance(ws, 'inventory')).toBe(500); // 4×50 + 6×50
  });

  test('over-receiving a line is rejected; a fully received PO cannot be received again', async () => {
    const { agent, ws } = await setup();
    const po = await createPO(agent, ws, [{ name: 'X', quantity: 5, unit_cost: 10 }]);
    const itemId = po.items[0].id;

    await agent
      .post(`/v1/purchase-orders/${po.id}/receive`)
      .set(h(ws))
      .send({ lines: [{ item_id: itemId, quantity: 9 }] })
      .expect(422);

    await agent.post(`/v1/purchase-orders/${po.id}/receive`).set(h(ws)).send({}).expect(200);
    // Already fully received → further receive rejected (bounds double-submit).
    await agent.post(`/v1/purchase-orders/${po.id}/receive`).set(h(ws)).send({}).expect(422);
  });

  test('receiving is workspace-isolated (404 from another workspace)', async () => {
    const { agent, ws } = await setup();
    const { agent: agentB, ws: wsB } = await setup();
    const po = await createPO(agent, ws, [{ name: 'Y', quantity: 1, unit_cost: 10 }]);
    await agentB.post(`/v1/purchase-orders/${po.id}/receive`).set(h(wsB)).send({}).expect(404);
    // Untouched for the owning workspace.
    const got = await agent.get(`/v1/purchase-orders/${po.id}`).set(h(ws)).expect(200);
    expect(got.body.data.status).toBe('draft');
  });
});

/**
 * Purchase order CRUD (Jira 8.4). A PO is a supplier commitment — no journal
 * posts here (that happens on receive, 8.5). Verifies: new-product lines create
 * an inactive product, existing-product lines are validated, GST totals, edit /
 * line-replace, delete guards, and tenancy.
 */
import { db } from '../src/db/models/index.js';
import { closeConnections, resetDb, createUser, createWorkspace } from './helpers.js';

const { Product } = db;

async function resetAll() {
  await db.sequelize.query('DELETE FROM purchase_order_items');
  await db.sequelize.query('DELETE FROM purchase_orders');
  await resetDb();
}

beforeEach(resetAll);
afterAll(closeConnections);

function h(ws) {
  return { 'X-Workspace-Id': ws.id };
}

async function setup(overrides = {}) {
  const { agent } = await createUser();
  const ws = await createWorkspace(agent, overrides);
  return { agent, ws };
}

const base = { supplier_name: 'Acme Supplies', order_date: '2026-06-01' };

describe('purchase order create', () => {
  test('new-product line introduces an inactive, stock-tracked product', async () => {
    const { agent, ws } = await setup();
    const res = await agent
      .post('/v1/purchase-orders')
      .set(h(ws))
      .send({
        ...base,
        lines: [{ name: 'Ethiopia Yirgacheffe 5kg', sku: 'ETH-5', quantity: 4, unit_cost: 60 }],
      })
      .expect(201);

    expect(res.body.data.po_number).toMatch(/^PO-\d{4}$/);
    expect(res.body.data.status).toBe('draft');
    // 4 × 60 = 240 ex-GST, +10% = 264.
    expect(res.body.data.subtotal).toBe(240);
    expect(res.body.data.tax_total).toBe(24);
    expect(res.body.data.total).toBe(264);
    expect(res.body.data.items).toHaveLength(1);

    const productId = res.body.data.items[0].product_id;
    expect(productId).toBeTruthy();
    const product = await Product.findByPk(productId);
    expect(product.name).toBe('Ethiopia Yirgacheffe 5kg');
    expect(product.track_inventory).toBe(true);
    expect(product.stock_quantity).toBe(0);
    // Inactive on every channel until priced + published.
    expect(product.visible_website).toBe(false);
    expect(product.visible_pos).toBe(false);
    expect(product.visible_wholesale).toBe(false);
    expect(Number(product.price)).toBe(0);
  });

  test('existing-product line snapshots the product name', async () => {
    const { agent, ws } = await setup();
    const product = await Product.create({
      workspace_id: ws.id,
      name: 'House Blend 1kg',
      price: 58,
      track_inventory: true,
      stock_quantity: 5,
    });
    const res = await agent
      .post('/v1/purchase-orders')
      .set(h(ws))
      .send({ ...base, lines: [{ product_id: product.id, quantity: 10, unit_cost: 30 }] })
      .expect(201);
    expect(res.body.data.items[0].product_id).toBe(product.id);
    expect(res.body.data.items[0].product_name).toBe('House Blend 1kg');
    expect(res.body.data.subtotal).toBe(300);
  });

  test('a product from another workspace is rejected, and no product is created', async () => {
    const { agent, ws } = await setup();
    const { ws: wsB } = await setup();
    const foreign = await Product.create({ workspace_id: wsB.id, name: 'Foreign', price: 1 });
    const before = await Product.count({ where: { workspace_id: ws.id } });
    await agent
      .post('/v1/purchase-orders')
      .set(h(ws))
      .send({ ...base, lines: [{ product_id: foreign.id, quantity: 1, unit_cost: 1 }] })
      .expect(422);
    // Transaction rolled back — no PO, and no stray product introduced.
    expect(await Product.count({ where: { workspace_id: ws.id } })).toBe(before);
  });

  test('non-registered workspace has no purchase GST', async () => {
    const { agent, ws } = await setup({ is_gst_registered: false });
    const res = await agent
      .post('/v1/purchase-orders')
      .set(h(ws))
      .send({ ...base, lines: [{ name: 'Widget', quantity: 2, unit_cost: 50 }] })
      .expect(201);
    expect(res.body.data.subtotal).toBe(100);
    expect(res.body.data.tax_total).toBe(0);
    expect(res.body.data.total).toBe(100);
  });
});

describe('purchase order update + delete', () => {
  test('replace lines recomputes totals; get returns items', async () => {
    const { agent, ws } = await setup();
    const created = await agent
      .post('/v1/purchase-orders')
      .set(h(ws))
      .send({ ...base, lines: [{ name: 'A', quantity: 1, unit_cost: 10 }] })
      .expect(201);
    const id = created.body.data.id;

    const updated = await agent
      .patch(`/v1/purchase-orders/${id}`)
      .set(h(ws))
      .send({ supplier_name: 'Acme Pty Ltd', lines: [{ name: 'B', quantity: 3, unit_cost: 20 }] })
      .expect(200);
    expect(updated.body.data.supplier_name).toBe('Acme Pty Ltd');
    expect(updated.body.data.subtotal).toBe(60);
    expect(updated.body.data.items).toHaveLength(1);
    expect(updated.body.data.items[0].product_name).toBe('B');

    const got = await agent.get(`/v1/purchase-orders/${id}`).set(h(ws)).expect(200);
    expect(got.body.data.items).toHaveLength(1);
  });

  test('draft PO can be deleted; get then 404s', async () => {
    const { agent, ws } = await setup();
    const created = await agent
      .post('/v1/purchase-orders')
      .set(h(ws))
      .send({ ...base, lines: [{ name: 'A', quantity: 1, unit_cost: 10 }] })
      .expect(201);
    await agent.delete(`/v1/purchase-orders/${created.body.data.id}`).set(h(ws)).expect(200);
    await agent.get(`/v1/purchase-orders/${created.body.data.id}`).set(h(ws)).expect(404);
  });

  test('list filters by status and is workspace-isolated', async () => {
    const { agent, ws } = await setup();
    const { agent: agentB, ws: wsB } = await setup();
    await agent
      .post('/v1/purchase-orders')
      .set(h(ws))
      .send({ ...base, status: 'ordered', lines: [{ name: 'A', quantity: 1, unit_cost: 10 }] })
      .expect(201);
    await agent
      .post('/v1/purchase-orders')
      .set(h(ws))
      .send({ ...base, lines: [{ name: 'B', quantity: 1, unit_cost: 10 }] })
      .expect(201);
    await agentB
      .post('/v1/purchase-orders')
      .set(h(wsB))
      .send({ ...base, lines: [{ name: 'C', quantity: 1, unit_cost: 10 }] })
      .expect(201);

    const all = await agent.get('/v1/purchase-orders').set(h(ws)).expect(200);
    expect(all.body.data).toHaveLength(2);
    const ordered = await agent.get('/v1/purchase-orders?status=ordered').set(h(ws)).expect(200);
    expect(ordered.body.data).toHaveLength(1);

    const bList = await agentB.get('/v1/purchase-orders').set(h(wsB)).expect(200);
    expect(bList.body.data).toHaveLength(1);
    await agentB.get(`/v1/purchase-orders/${all.body.data[0].id}`).set(h(wsB)).expect(404);
  });
});

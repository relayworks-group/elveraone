/**
 * Purchase Orders (EPIC 8, stories 8.4 + 8.5) integration tests. Real HTTP layer
 * via supertest against MySQL + Redis.
 *
 * Requires:  DB_NAME=elvera_test npm run migrate -w apps/api
 */
import { closeConnections, createUser, createWorkspace, resetDb } from './helpers.js';

beforeEach(async () => {
  await resetDb();
});

afterAll(async () => {
  await closeConnections();
});

async function seedAccounts(agent, wsId) {
  await agent.post('/v1/accounts/seed-defaults').set('X-Workspace-Id', wsId).expect(201);
}

async function addPO(agent, wsId, body) {
  return agent.post('/v1/purchase-orders').set('X-Workspace-Id', wsId).send(body);
}

async function getProductByName(agent, wsId, name) {
  const res = await agent
    .get('/v1/products')
    .set('X-Workspace-Id', wsId)
    .query({ q: name, limit: 50 })
    .expect(200);
  return res.body.data.find((p) => p.name === name);
}

describe('Purchase orders CRUD', () => {
  test('creating a PO computes line totals, subtotal and GST', async () => {
    const alice = await createUser();
    const wsA = await createWorkspace(alice.agent);
    await seedAccounts(alice.agent, wsA.id);

    const res = await addPO(alice.agent, wsA.id, {
      vendor_name: 'Acme Supplies',
      status: 'ordered',
      items: [{ name: 'Widget', quantity_ordered: 10, unit_cost: 5 }],
    });
    expect(res.status).toBe(201);
    expect(Number(res.body.data.subtotal)).toBe(50);
    expect(Number(res.body.data.gst_amount)).toBe(5); // 10% on 50, GST-registered
    expect(Number(res.body.data.total)).toBe(55);
    expect(res.body.data.po_number).toMatch(/^PO-\d{5}$/);
  });
});

describe('Receiving a purchase order', () => {
  test('receiving creates the product, adds stock, and posts a balanced journal', async () => {
    const alice = await createUser();
    const wsA = await createWorkspace(alice.agent);
    await seedAccounts(alice.agent, wsA.id);

    const po = (
      await addPO(alice.agent, wsA.id, {
        vendor_name: 'Acme',
        status: 'ordered',
        items: [{ name: 'Gizmo', quantity_ordered: 10, unit_cost: 5 }],
      })
    ).body.data;

    const received = await alice.agent
      .post(`/v1/purchase-orders/${po.id}/receive`)
      .set('X-Workspace-Id', wsA.id)
      .send({})
      .expect(200);
    expect(received.body.data.status).toBe('received');
    expect(received.body.data.items[0].quantity_received).toBe(10);

    // A product was created with the received stock and cost.
    const product = await getProductByName(alice.agent, wsA.id, 'Gizmo');
    expect(product).toBeTruthy();
    expect(product.stock_quantity).toBe(10);

    // The purchase-receipt journal balances (Dr inventory 50 + Dr GST 5 = Cr AP 55).
    const journals = await alice.agent
      .get('/v1/journals')
      .set('X-Workspace-Id', wsA.id)
      .query({ source_type: 'purchase_receipt' })
      .expect(200);
    expect(journals.body.data.length).toBe(1);
    const lines = journals.body.data[0].lines;
    const debit = lines.reduce((s, l) => s + Number(l.debit), 0);
    const credit = lines.reduce((s, l) => s + Number(l.credit), 0);
    expect(debit).toBe(credit);
    expect(credit).toBe(55);
  });

  test('partial receipts transition status and accumulate stock', async () => {
    const alice = await createUser();
    const wsA = await createWorkspace(alice.agent);
    await seedAccounts(alice.agent, wsA.id);

    const po = (
      await addPO(alice.agent, wsA.id, {
        vendor_name: 'Acme',
        status: 'ordered',
        items: [{ name: 'Sprocket', quantity_ordered: 10, unit_cost: 2 }],
      })
    ).body.data;
    const itemId = po.items[0].id;

    const partial = await alice.agent
      .post(`/v1/purchase-orders/${po.id}/receive`)
      .set('X-Workspace-Id', wsA.id)
      .send({ lines: [{ item_id: itemId, quantity: 4 }] })
      .expect(200);
    expect(partial.body.data.status).toBe('partially_received');

    const done = await alice.agent
      .post(`/v1/purchase-orders/${po.id}/receive`)
      .set('X-Workspace-Id', wsA.id)
      .send({ lines: [{ item_id: itemId, quantity: 6 }] })
      .expect(200);
    expect(done.body.data.status).toBe('received');

    const product = await getProductByName(alice.agent, wsA.id, 'Sprocket');
    expect(product.stock_quantity).toBe(10);
  });

  test('receiving a second batch accumulates stock (cost is weighted-averaged per-PO)', async () => {
    const alice = await createUser();
    const wsA = await createWorkspace(alice.agent);
    await seedAccounts(alice.agent, wsA.id);

    // First PO for a new product at cost 5.
    const po1 = (
      await addPO(alice.agent, wsA.id, {
        vendor_name: 'Acme',
        status: 'ordered',
        items: [{ name: 'Cog', quantity_ordered: 10, unit_cost: 5 }],
      })
    ).body.data;
    await alice.agent
      .post(`/v1/purchase-orders/${po1.id}/receive`)
      .set('X-Workspace-Id', wsA.id)
      .send({})
      .expect(200);
    const product = await getProductByName(alice.agent, wsA.id, 'Cog');

    // Second PO referencing the same product at cost 7.
    const po2 = (
      await addPO(alice.agent, wsA.id, {
        vendor_name: 'Acme',
        status: 'ordered',
        items: [{ product_id: product.id, name: 'Cog', quantity_ordered: 10, unit_cost: 7 }],
      })
    ).body.data;
    await alice.agent
      .post(`/v1/purchase-orders/${po2.id}/receive`)
      .set('X-Workspace-Id', wsA.id)
      .send({})
      .expect(200);

    const updated = await getProductByName(alice.agent, wsA.id, 'Cog');
    expect(updated.stock_quantity).toBe(20);

    // Weighted-average cost (10*5 + 10*7)/20 = 6 flows into COGS at sale time.
    await alice.agent
      .patch(`/v1/products/${updated.id}`)
      .set('X-Workspace-Id', wsA.id)
      .send({ price: 20 })
      .expect(200);
    await alice.agent
      .post('/v1/pos/sales')
      .set('X-Workspace-Id', wsA.id)
      .send({ items: [{ product_id: updated.id, quantity: 5 }] })
      .expect(201);

    const journals = await alice.agent
      .get('/v1/journals')
      .set('X-Workspace-Id', wsA.id)
      .query({ source_type: 'sale' })
      .expect(200);
    const lines = journals.body.data[0].lines;
    // COGS = 5 units * weighted-average 6 = 30.
    const cogsLine = lines.find((l) => Number(l.debit) === 30);
    expect(cogsLine).toBeTruthy();
  });

  test('over-receiving is rejected', async () => {
    const alice = await createUser();
    const wsA = await createWorkspace(alice.agent);
    await seedAccounts(alice.agent, wsA.id);
    const po = (
      await addPO(alice.agent, wsA.id, {
        vendor_name: 'Acme',
        status: 'ordered',
        items: [{ name: 'Bolt', quantity_ordered: 3, unit_cost: 1 }],
      })
    ).body.data;

    const res = await alice.agent
      .post(`/v1/purchase-orders/${po.id}/receive`)
      .set('X-Workspace-Id', wsA.id)
      .send({ lines: [{ item_id: po.items[0].id, quantity: 5 }] });
    expect(res.status).toBe(422);
  });
});

describe('Purchase orders tenancy', () => {
  test('a user cannot read or receive another workspace PO', async () => {
    const alice = await createUser();
    const bob = await createUser();
    const wsA = await createWorkspace(alice.agent);
    await createWorkspace(bob.agent);
    await seedAccounts(alice.agent, wsA.id);

    const po = (
      await addPO(alice.agent, wsA.id, {
        vendor_name: 'Acme',
        status: 'ordered',
        items: [{ name: 'Nut', quantity_ordered: 1, unit_cost: 1 }],
      })
    ).body.data;

    const read = await bob.agent.get(`/v1/purchase-orders/${po.id}`).set('X-Workspace-Id', wsA.id);
    expect([403, 404]).toContain(read.status);

    const receive = await bob.agent
      .post(`/v1/purchase-orders/${po.id}/receive`)
      .set('X-Workspace-Id', wsA.id)
      .send({});
    expect([403, 404]).toContain(receive.status);
  });
});

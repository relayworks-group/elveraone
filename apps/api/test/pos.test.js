/**
 * POS (EPIC 8, story 8.1) integration tests. Real HTTP layer via supertest
 * against MySQL + Redis.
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

async function addProduct(agent, wsId, body) {
  const res = await agent.post('/v1/products').set('X-Workspace-Id', wsId).send(body).expect(201);
  return res.body.data;
}

async function getProduct(agent, wsId, id) {
  const res = await agent.get(`/v1/products/${id}`).set('X-Workspace-Id', wsId).expect(200);
  return res.body.data;
}

describe('POS sale', () => {
  test('a sale creates a paid order + invoice, decrements stock, posts a balanced journal', async () => {
    const alice = await createUser();
    const wsA = await createWorkspace(alice.agent);
    await seedAccounts(alice.agent, wsA.id);

    const product = await addProduct(alice.agent, wsA.id, {
      name: 'Coffee Mug',
      price: 11,
      track_inventory: true,
      stock_quantity: 5,
      visible_pos: true,
    });

    const res = await alice.agent
      .post('/v1/pos/sales')
      .set('X-Workspace-Id', wsA.id)
      .send({ items: [{ product_id: product.id, quantity: 2 }], payment_method: 'card' })
      .expect(201);

    const { order, invoice } = res.body.data;
    expect(order.channel).toBe('pos');
    expect(order.status).toBe('paid');
    expect(Number(order.total)).toBe(22);
    expect(Number(order.gst_amount)).toBe(2); // 22 / 11
    expect(Number(order.subtotal)).toBe(20);
    expect(invoice.status).toBe('paid');
    expect(Number(invoice.total)).toBe(22);

    // Stock went down by 2.
    const after = await getProduct(alice.agent, wsA.id, product.id);
    expect(after.stock_quantity).toBe(3);

    // The sale journal balances.
    const journals = await alice.agent
      .get('/v1/journals')
      .set('X-Workspace-Id', wsA.id)
      .query({ source_type: 'sale' })
      .expect(200);
    expect(journals.body.data.length).toBe(1);
    const lines = journals.body.data[0].lines;
    const debit = lines.reduce((s, l) => s + Number(l.debit), 0);
    const credit = lines.reduce((s, l) => s + Number(l.credit), 0);
    expect(debit).toBe(credit);

    // The order and invoice show up in their listings.
    const orders = await alice.agent.get('/v1/orders').set('X-Workspace-Id', wsA.id).expect(200);
    expect(orders.body.data.map((o) => o.id)).toContain(order.id);
    const invoices = await alice.agent
      .get('/v1/invoices')
      .set('X-Workspace-Id', wsA.id)
      .expect(200);
    expect(invoices.body.data.map((i) => i.id)).toContain(invoice.id);
  });

  test('overselling tracked stock is rejected', async () => {
    const alice = await createUser();
    const wsA = await createWorkspace(alice.agent);
    await seedAccounts(alice.agent, wsA.id);
    const product = await addProduct(alice.agent, wsA.id, {
      name: 'Rare Item',
      price: 10,
      track_inventory: true,
      stock_quantity: 3,
    });

    const res = await alice.agent
      .post('/v1/pos/sales')
      .set('X-Workspace-Id', wsA.id)
      .send({ items: [{ product_id: product.id, quantity: 10 }] });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('insufficient_stock');
  });

  test('a repeated Idempotency-Key returns the same sale and decrements stock once', async () => {
    const alice = await createUser();
    const wsA = await createWorkspace(alice.agent);
    await seedAccounts(alice.agent, wsA.id);
    const product = await addProduct(alice.agent, wsA.id, {
      name: 'Sticker',
      price: 5,
      track_inventory: true,
      stock_quantity: 10,
    });

    const body = { items: [{ product_id: product.id, quantity: 1 }] };
    const key = 'pos-sale-key-123';

    const first = await alice.agent
      .post('/v1/pos/sales')
      .set('X-Workspace-Id', wsA.id)
      .set('Idempotency-Key', key)
      .send(body)
      .expect(201);

    const second = await alice.agent
      .post('/v1/pos/sales')
      .set('X-Workspace-Id', wsA.id)
      .set('Idempotency-Key', key)
      .send(body)
      .expect(201);

    // Same order returned, stock only decremented once.
    expect(second.body.data.order.id).toBe(first.body.data.order.id);
    const after = await getProduct(alice.agent, wsA.id, product.id);
    expect(after.stock_quantity).toBe(9);
  });

  test('COGS is posted when the product has a cost price from a received PO', async () => {
    const alice = await createUser();
    const wsA = await createWorkspace(alice.agent);
    await seedAccounts(alice.agent, wsA.id);

    // Bring in stock with a known cost via a PO receipt.
    const po = (
      await alice.agent
        .post('/v1/purchase-orders')
        .set('X-Workspace-Id', wsA.id)
        .send({
          vendor_name: 'Acme',
          status: 'ordered',
          items: [{ name: 'Boxed Set', quantity_ordered: 5, unit_cost: 4 }],
        })
        .expect(201)
    ).body.data;
    await alice.agent
      .post(`/v1/purchase-orders/${po.id}/receive`)
      .set('X-Workspace-Id', wsA.id)
      .send({})
      .expect(200);

    const list = await alice.agent
      .get('/v1/products')
      .set('X-Workspace-Id', wsA.id)
      .query({ q: 'Boxed Set' })
      .expect(200);
    const product = list.body.data.find((p) => p.name === 'Boxed Set');
    expect(product.stock_quantity).toBe(5);

    // The received product starts with no retail price; set one before selling.
    await alice.agent
      .patch(`/v1/products/${product.id}`)
      .set('X-Workspace-Id', wsA.id)
      .send({ price: 10 })
      .expect(200);

    await alice.agent
      .post('/v1/pos/sales')
      .set('X-Workspace-Id', wsA.id)
      .send({ items: [{ product_id: product.id, quantity: 2 }] })
      .expect(201);

    const journals = await alice.agent
      .get('/v1/journals')
      .set('X-Workspace-Id', wsA.id)
      .query({ source_type: 'sale' })
      .expect(200);
    const lines = journals.body.data[0].lines;
    // COGS = 2 * 4 = 8 appears as a debit line.
    const cogsLine = lines.find((l) => Number(l.debit) === 8);
    expect(cogsLine).toBeTruthy();
    const debit = lines.reduce((s, l) => s + Number(l.debit), 0);
    const credit = lines.reduce((s, l) => s + Number(l.credit), 0);
    expect(debit).toBe(credit);
  });
});

describe('POS tenancy', () => {
  test('a non-member cannot post a sale to another workspace', async () => {
    const alice = await createUser();
    const bob = await createUser();
    const wsA = await createWorkspace(alice.agent);
    await createWorkspace(bob.agent);
    await seedAccounts(alice.agent, wsA.id);
    const product = await addProduct(alice.agent, wsA.id, {
      name: 'Thing',
      price: 10,
      track_inventory: true,
      stock_quantity: 5,
    });

    const res = await bob.agent
      .post('/v1/pos/sales')
      .set('X-Workspace-Id', wsA.id)
      .send({ items: [{ product_id: product.id, quantity: 1 }] });
    expect([403, 404]).toContain(res.status);
  });
});

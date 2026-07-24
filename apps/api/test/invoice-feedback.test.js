/**
 * Invoice client-feedback features (2026-06-15):
 *   INV-103 approve without sending
 *   INV-104 GST inclusive vs exclusive line maths
 *   INV-105 product/SKU snapshot on a line
 */
import { app } from '../src/app.js';
import { sequelize } from '../src/db/connection.js';
import { closeConnections, resetDb, createUser, createWorkspace } from './helpers.js';

async function resetAll() {
  await sequelize.query('DELETE FROM invoice_items');
  await sequelize.query('DELETE FROM invoices');
  await resetDb();
}
beforeEach(resetAll);
afterAll(closeConnections);

const base = (items) => ({
  customer_name: 'Atlas Coffee Co.',
  customer_email: 'ap@atlascoffee.com.au',
  issue_date: '2026-06-15',
  items,
});

describe('invoice GST inclusive / exclusive (INV-104)', () => {
  test('exclusive adds GST on top; inclusive backs it out — same gross, same totals', async () => {
    const { agent } = await createUser();
    const ws = await createWorkspace(agent);

    // Exclusive: rate 100 → amount 100, gst 10, total 110.
    const exc = await agent
      .post('/v1/invoices')
      .set('X-Workspace-Id', ws.id)
      .send(base([{ description: 'Beans', quantity: 1, rate: 100, gst_mode: 'exclusive' }]))
      .expect(201);
    expect(exc.body.data.subtotal).toBe(100);
    expect(exc.body.data.gst_total).toBe(10);
    expect(exc.body.data.total).toBe(110);
    expect(exc.body.data.items[0].gst_mode).toBe('exclusive');

    // Inclusive: rate 110 already includes GST → amount 100, gst 10, total 110.
    const inc = await agent
      .post('/v1/invoices')
      .set('X-Workspace-Id', ws.id)
      .send(base([{ description: 'Beans', quantity: 1, rate: 110, gst_mode: 'inclusive' }]))
      .expect(201);
    expect(inc.body.data.subtotal).toBe(100);
    expect(inc.body.data.gst_total).toBe(10);
    expect(inc.body.data.total).toBe(110);
    expect(inc.body.data.items[0].gst_mode).toBe('inclusive');
  });

  test('gst_free line carries no GST regardless of mode', async () => {
    const { agent } = await createUser();
    const ws = await createWorkspace(agent);
    const res = await agent
      .post('/v1/invoices')
      .set('X-Workspace-Id', ws.id)
      .send(
        base([
          { description: 'Export', quantity: 2, rate: 50, gst_status: 'gst_free', gst_mode: 'inclusive' },
        ]),
      )
      .expect(201);
    expect(res.body.data.subtotal).toBe(100);
    expect(res.body.data.gst_total).toBe(0);
    expect(res.body.data.total).toBe(100);
  });
});

describe('invoice product/SKU snapshot (INV-105)', () => {
  test('product_id and sku are persisted on the line', async () => {
    const { agent } = await createUser();
    const ws = await createWorkspace(agent);
    const prod = await agent
      .post('/v1/products')
      .set('X-Workspace-Id', ws.id)
      .send({ name: 'House Blend 1kg', sku: 'EB-HB-1K', price: 34 })
      .expect(201);

    const res = await agent
      .post('/v1/invoices')
      .set('X-Workspace-Id', ws.id)
      .send(
        base([
          {
            product_id: prod.body.data.id,
            sku: 'EB-HB-1K',
            description: 'House Blend 1kg',
            quantity: 20,
            rate: 34,
          },
        ]),
      )
      .expect(201);
    expect(res.body.data.items[0].product_id).toBe(prod.body.data.id);
    expect(res.body.data.items[0].sku).toBe('EB-HB-1K');
  });
});

describe('invoice approve without sending (INV-103)', () => {
  test('a draft can be approved; non-draft cannot', async () => {
    const { agent } = await createUser();
    const ws = await createWorkspace(agent);
    const inv = await agent
      .post('/v1/invoices')
      .set('X-Workspace-Id', ws.id)
      .send(base([{ description: 'Service', quantity: 1, rate: 200 }]))
      .expect(201);
    expect(inv.body.data.status).toBe('draft');

    const approved = await agent
      .post(`/v1/invoices/${inv.body.data.id}/approve`)
      .set('X-Workspace-Id', ws.id)
      .expect(200);
    expect(approved.body.data.status).toBe('approved');

    // Approving again (now 'approved') is rejected.
    await agent.post(`/v1/invoices/${inv.body.data.id}/approve`).set('X-Workspace-Id', ws.id).expect(422);
  });
});

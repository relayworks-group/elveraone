/**
 * Stripe Connect storefront payments (ADR 0001). These cover the parts that
 * don't need a live Stripe key: the checkout payment-routing gate, and that
 * the onboarding endpoints are admin-gated. The actual account creation /
 * destination-charge wiring is exercised against Stripe test mode manually.
 */
import request from 'supertest';
import { app } from '../src/app.js';
import { sequelize } from '../src/db/connection.js';
import { db } from '../src/db/models/index.js';
import { closeConnections, resetDb, createUser, createWorkspace } from './helpers.js';

const { Workspace } = db;

async function resetAll() {
  for (const t of ['order_items', 'orders', 'product_variations', 'products']) {
    await sequelize.query(`DELETE FROM ${t}`);
  }
  await resetDb();
}

beforeEach(resetAll);
afterAll(closeConnections);

async function storeWithProduct(agent, ws) {
  const res = await agent
    .post('/v1/products')
    .set('X-Workspace-Id', ws.id)
    .send({ name: 'Cap', price: 25, track_inventory: false, visible_website: true })
    .expect(201);
  return res.body.data;
}

function checkoutBody(product) {
  return {
    lines: [{ product_id: product.id, qty: 1 }],
    contact: { email: 'shopper@example.com', name: 'Pat' },
    shipping_address: { line1: '1 Test St', city: 'Sydney', state: 'NSW', postcode: '2000', country: 'AU' },
  };
}

describe('Stripe Connect payment gate', () => {
  test('checkout is blocked until the store completes Connect onboarding', async () => {
    const { agent } = await createUser();
    const ws = await createWorkspace(agent);
    const workspace = await Workspace.findByPk(ws.id);
    const product = await storeWithProduct(agent, ws);

    // No connected account → blocked, and crucially NO order is created.
    let res = await request(app)
      .post(`/v1/public/stores/${workspace.slug}/checkout-sessions`)
      .set('Idempotency-Key', 'connect-key-001')
      .send(checkoutBody(product))
      .expect(422);
    expect(res.body.error.details?.reason).toBe('payments_not_enabled');
    expect(await db.Order.count({ where: { workspace_id: ws.id } })).toBe(0);

    // Account exists but charges not yet enabled → still blocked.
    await workspace.update({ stripe_account_id: 'acct_test', stripe_charges_enabled: false });
    res = await request(app)
      .post(`/v1/public/stores/${workspace.slug}/checkout-sessions`)
      .set('Idempotency-Key', 'connect-key-002')
      .send(checkoutBody(product))
      .expect(422);
    expect(res.body.error.details?.reason).toBe('payments_not_enabled');

    // charges_enabled → passes the gate; reaches Stripe, which fails with no
    // key in the test env (proves the gate let it through, not a 422).
    await workspace.update({ stripe_charges_enabled: true });
    res = await request(app)
      .post(`/v1/public/stores/${workspace.slug}/checkout-sessions`)
      .set('Idempotency-Key', 'connect-key-003')
      .send(checkoutBody(product));
    expect(res.body.error?.code).toBe('stripe_failed');
  });

  test('Connect onboarding endpoints require an admin and a workspace', async () => {
    // No auth at all → 401.
    await request(app).get('/v1/payments/connect/status').expect(401);

    const { agent } = await createUser();
    const ws = await createWorkspace(agent);
    // Authed owner (>= admin) with workspace context: status works and
    // reports a not-yet-connected store without calling Stripe.
    const res = await agent.get('/v1/payments/connect/status').set('X-Workspace-Id', ws.id).expect(200);
    expect(res.body.data.connected).toBe(false);
    expect(res.body.data.ready).toBe(false);
  });
});

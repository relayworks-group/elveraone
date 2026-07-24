/**
 * Storefront customer accounts — register / login / session / order history.
 * Customers are tenant-scoped; the session is a signed HTTP-only cookie bound
 * to one workspace.
 */
import request from 'supertest';
import { app } from '../src/app.js';
import { sequelize } from '../src/db/connection.js';
import { db } from '../src/db/models/index.js';
import { closeConnections, resetDb, createUser, createWorkspace } from './helpers.js';

const { Workspace, Customer, Order } = db;

async function resetAll() {
  for (const t of ['orders', 'customers']) await sequelize.query(`DELETE FROM ${t}`);
  await resetDb();
}

beforeEach(resetAll);
afterAll(closeConnections);

async function setupStore() {
  const { agent } = await createUser();
  const ws = await createWorkspace(agent);
  const workspace = await Workspace.findByPk(ws.id);
  return { ws, slug: workspace.slug };
}

describe('storefront customer auth', () => {
  test('register issues a session cookie and /me returns the customer', async () => {
    const { slug } = await setupStore();
    const agent = request.agent(app);

    const reg = await agent
      .post(`/v1/public/stores/${slug}/auth/register`)
      .send({ name: 'Pat Buyer', email: 'Pat@Example.com', password: 'hunter2pass' })
      .expect(201);
    expect(reg.body.data.email).toBe('pat@example.com');
    expect(reg.body.data.password_hash).toBeUndefined();
    expect(reg.headers['set-cookie'].join(';')).toMatch(/customer_token=/);

    const me = await agent.get(`/v1/public/stores/${slug}/auth/me`).expect(200);
    expect(me.body.data.email).toBe('pat@example.com');
  });

  test('duplicate registration is rejected; wrong password fails login', async () => {
    const { slug } = await setupStore();
    const agent = request.agent(app);
    const body = { name: 'Pat', email: 'pat@example.com', password: 'hunter2pass' };

    await agent.post(`/v1/public/stores/${slug}/auth/register`).send(body).expect(201);
    await request(app).post(`/v1/public/stores/${slug}/auth/register`).send(body).expect(409);

    await request(app)
      .post(`/v1/public/stores/${slug}/auth/login`)
      .send({ email: 'pat@example.com', password: 'wrongpass' })
      .expect(401);

    const ok = await request(app)
      .post(`/v1/public/stores/${slug}/auth/login`)
      .send({ email: 'pat@example.com', password: 'hunter2pass' })
      .expect(200);
    expect(ok.body.data.email).toBe('pat@example.com');
  });

  test('registering claims an existing CRM customer and keeps its orders', async () => {
    const { ws, slug } = await setupStore();
    // A CRM row from a past order — no password yet.
    const customer = await Customer.create({
      workspace_id: ws.id,
      name: 'Existing Shopper',
      email: 'shopper@example.com',
    });
    await Order.create({
      workspace_id: ws.id,
      contact_email: 'shopper@example.com',
      status: 'paid',
      total: 42.5,
      currency: 'AUD',
      shipping_address: { line1: '1 Test St', city: 'Sydney', country: 'AU' },
      idempotency_key: 'test-order-1',
    });

    const agent = request.agent(app);
    const reg = await agent
      .post(`/v1/public/stores/${slug}/auth/register`)
      .send({ name: 'Existing Shopper', email: 'shopper@example.com', password: 'hunter2pass' })
      .expect(201);
    // Same row was claimed — not a duplicate.
    expect(reg.body.data.id).toBe(customer.id);
    const all = await Customer.findAll({ where: { workspace_id: ws.id, email: 'shopper@example.com' } });
    expect(all).toHaveLength(1);

    const orders = await agent.get(`/v1/public/stores/${slug}/auth/orders`).expect(200);
    expect(orders.body.data).toHaveLength(1);
    expect(orders.body.data[0].status).toBe('paid');
  });

  test('me requires a session and is scoped to the right store', async () => {
    const { slug } = await setupStore();
    // No cookie → 401.
    await request(app).get(`/v1/public/stores/${slug}/auth/me`).expect(401);

    // A session for store A must not authenticate against store B.
    const other = await setupStore();
    const agent = request.agent(app);
    await agent
      .post(`/v1/public/stores/${slug}/auth/register`)
      .send({ name: 'Pat', email: 'pat@example.com', password: 'hunter2pass' })
      .expect(201);
    await agent.get(`/v1/public/stores/${other.slug}/auth/me`).expect(401);

    // Logout clears the session.
    await agent.post(`/v1/public/stores/${slug}/auth/logout`).expect(200);
    await agent.get(`/v1/public/stores/${slug}/auth/me`).expect(401);
  });
});

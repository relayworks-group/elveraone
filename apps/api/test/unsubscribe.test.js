/**
 * Public marketing unsubscribe (Jira 7.8). A signed, tenant-agnostic token in
 * the email/SMS footer clears the customer's consent with one click.
 */
import request from 'supertest';
import { app } from '../src/app.js';
import { sequelize } from '../src/db/connection.js';
import { db } from '../src/db/models/index.js';
import { createUnsubscribeToken } from '../src/lib/unsubscribe-token.js';
import { closeConnections, resetDb, createUser, createWorkspace } from './helpers.js';

const { Customer } = db;

async function resetAll() {
  await sequelize.query('DELETE FROM customers');
  await resetDb();
}
beforeEach(resetAll);
afterAll(closeConnections);

async function seedCustomer(workspaceId) {
  return Customer.create({
    workspace_id: workspaceId,
    name: 'Mia Cheng',
    email: 'mia@example.com',
    marketing_consent: true,
  });
}

describe('public unsubscribe', () => {
  test('a valid token clears consent and is idempotent', async () => {
    const { agent } = await createUser();
    const ws = await createWorkspace(agent);
    const customer = await seedCustomer(ws.id);
    const token = createUnsubscribeToken(ws.id, customer.id);

    const first = await request(app).get(`/v1/public/unsubscribe?token=${token}`).expect(200);
    expect(first.body.data).toEqual(
      expect.objectContaining({ ok: true, already: false, email: 'mia@example.com' }),
    );
    expect((await Customer.findByPk(customer.id)).unsubscribed_at).toBeTruthy();

    // Second click just reports "already", doesn't error.
    const second = await request(app).get(`/v1/public/unsubscribe?token=${token}`).expect(200);
    expect(second.body.data.already).toBe(true);
  });

  test('a tampered or missing token is rejected', async () => {
    await request(app).get('/v1/public/unsubscribe?token=not-a-real-token').expect(422);
    await request(app).get('/v1/public/unsubscribe').expect(422);
  });

  test('a validly-signed token for a customer in another workspace 404s', async () => {
    const a = await createUser();
    const wsA = await createWorkspace(a.agent);
    const b = await createUser();
    const wsB = await createWorkspace(b.agent);
    const customerA = await seedCustomer(wsA.id);
    // Sign the real customer but claim the wrong workspace — no such row.
    const token = createUnsubscribeToken(wsB.id, customerA.id);
    await request(app).get(`/v1/public/unsubscribe?token=${token}`).expect(404);
  });
});

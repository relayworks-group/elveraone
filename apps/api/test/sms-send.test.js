/**
 * One-off SMS endpoint — POST /v1/sms/send.
 *
 * Sends a single SMS to a chosen customer OR an ad-hoc phone number (distinct
 * from campaign fan-out). In the test env the SMS transport is the no-op
 * provider, so no real Twilio traffic occurs; we assert the flow: resolution
 * (customer vs raw number), phone normalisation, STOP opt-out enforcement,
 * tenancy, and the outbound interaction landing on the customer timeline.
 */
import { db } from '../src/db/models/index.js';
import { closeConnections, resetDb, createUser, createWorkspace } from './helpers.js';

const { Customer } = db;

async function resetAll() {
  await db.sequelize.query('DELETE FROM customer_interactions');
  await db.sequelize.query('DELETE FROM customers');
  await resetDb();
}

beforeEach(resetAll);
afterAll(closeConnections);

function h(ws) {
  return { 'X-Workspace-Id': ws.id };
}

async function setup() {
  const { agent } = await createUser();
  const ws = await createWorkspace(agent);
  return { agent, ws };
}

async function makeCustomer(agent, ws, overrides = {}) {
  const res = await agent
    .post('/v1/customers')
    .set(h(ws))
    .send({ name: 'Sam Songbird', email: `sam-${Date.now()}@example.com`, phone: '+61 412 345 678', ...overrides })
    .expect(201);
  return res.body.data;
}

describe('POST /v1/sms/send', () => {
  test('sends to a customer’s stored phone and logs an outbound sms interaction', async () => {
    const { agent, ws } = await setup();
    const customer = await makeCustomer(agent, ws);

    const res = await agent
      .post('/v1/sms/send')
      .set(h(ws))
      .send({ customer_id: customer.id, body: 'Your order is ready for pickup!' })
      .expect(201);

    expect(res.body.data.message_id).toBeTruthy();
    expect(res.body.data.to).toBe('+61412345678'); // formatting stripped
    expect(res.body.data.customer_id).toBe(customer.id);

    const timeline = await agent.get(`/v1/customers/${customer.id}/interactions`).set(h(ws)).expect(200);
    const sms = timeline.body.data.find((i) => i.type === 'sms');
    expect(sms).toBeTruthy();
    expect(sms.direction).toBe('outbound');
    expect(sms.body).toBe('Your order is ready for pickup!');
  });

  test('sends to an ad-hoc number with no matching customer (nothing to log)', async () => {
    const { agent, ws } = await setup();
    const res = await agent
      .post('/v1/sms/send')
      .set(h(ws))
      .send({ phone: '+61 400 111 222', body: 'Hi from Elvera' })
      .expect(201);
    expect(res.body.data.to).toBe('+61400111222');
    expect(res.body.data.customer_id).toBeNull();
    expect(res.body.data.interaction_id).toBeNull();
  });

  test('an ad-hoc number that belongs to a known customer attaches and logs to them', async () => {
    const { agent, ws } = await setup();
    const customer = await makeCustomer(agent, ws, { phone: '+61 400 999 888' });

    const res = await agent
      .post('/v1/sms/send')
      .set(h(ws))
      .send({ phone: '+61 400 999 888', body: 'Loyalty offer' })
      .expect(201);
    expect(res.body.data.customer_id).toBe(customer.id);
    expect(res.body.data.interaction_id).toBeTruthy();
  });

  test('a phone override beats the customer’s stored number', async () => {
    const { agent, ws } = await setup();
    const customer = await makeCustomer(agent, ws);
    const res = await agent
      .post('/v1/sms/send')
      .set(h(ws))
      .send({ customer_id: customer.id, phone: '0499 000 111', body: 'Sent to your other number' })
      .expect(201);
    expect(res.body.data.to).toBe('0499000111');
  });

  test('customer with no phone and no override → 422 with a helpful message', async () => {
    const { agent, ws } = await setup();
    const customer = await makeCustomer(agent, ws, { phone: '' });
    const res = await agent
      .post('/v1/sms/send')
      .set(h(ws))
      .send({ customer_id: customer.id, body: 'hello' });
    expect(res.status).toBe(422);
    expect(res.body.error.message).toMatch(/no phone number/i);
  });

  test('missing both customer_id and phone → 422 (schema)', async () => {
    const { agent, ws } = await setup();
    await agent.post('/v1/sms/send').set(h(ws)).send({ body: 'hello' }).expect(422);
  });

  test('garbage phone → 422', async () => {
    const { agent, ws } = await setup();
    await agent.post('/v1/sms/send').set(h(ws)).send({ phone: '12', body: 'hello' }).expect(422);
  });

  test('a customer who texted STOP cannot be messaged (422)', async () => {
    const { agent, ws } = await setup();
    const customer = await makeCustomer(agent, ws);
    await Customer.update({ unsubscribed_at: new Date() }, { where: { id: customer.id } });

    const res = await agent
      .post('/v1/sms/send')
      .set(h(ws))
      .send({ customer_id: customer.id, body: 'please come back' });
    expect(res.status).toBe(422);
    expect(res.body.error.message).toMatch(/opted out/i);
  });

  test('cross-workspace customer_id → 404', async () => {
    const { agent, ws } = await setup();
    const { agent: agentB, ws: wsB } = await setup();
    const customerB = await makeCustomer(agentB, wsB);

    await agent
      .post('/v1/sms/send')
      .set(h(ws))
      .send({ customer_id: customerB.id, body: 'sneaky' })
      .expect(404);
  });
});

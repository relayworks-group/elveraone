/**
 * Email & SMS campaigns — CRUD over HTTP plus the send pipeline run
 * inline (the BullMQ worker logic without the queue). The email/SMS
 * adapters are no-ops in the test env, returning a fake messageId, so
 * we assert the fan-out, idempotency, consent gating, and per-recipient
 * records rather than real delivery.
 */
import { sequelize } from '../src/db/connection.js';
import { db } from '../src/db/models/index.js';
import { campaignSendService } from '../src/modules/campaign/campaign-send.service.js';
import { __test } from '../src/modules/campaign/campaign-send.service.js';
import { closeConnections, resetDb, createUser, createWorkspace } from './helpers.js';

const { Customer, CampaignSend, Campaign, CustomerSegment, CustomerSegmentMember } = db;

async function resetAll() {
  for (const t of [
    'campaign_sends',
    'campaigns',
    'customer_segment_members',
    'customer_segments',
    'customers',
  ]) {
    await sequelize.query(`DELETE FROM ${t}`);
  }
  await resetDb();
}

beforeEach(resetAll);
afterAll(closeConnections);

async function makeCustomer(workspaceId, over = {}) {
  return Customer.create({
    workspace_id: workspaceId,
    name: over.name || 'Mia Cheng',
    email: over.email ?? `c${Math.round(Math.random() * 1e9)}@example.com`,
    phone: over.phone ?? '+61423884002',
    marketing_consent: over.marketing_consent ?? true,
    ...over,
  });
}

describe('campaign CRUD', () => {
  test('create, list, get, patch, delete', async () => {
    const { agent } = await createUser();
    const ws = await createWorkspace(agent);

    const created = await agent
      .post('/v1/campaigns')
      .set('X-Workspace-Id', ws.id)
      .send({ name: 'Winter sale', channel: 'email', subject: 'Hi {{first_name}}', body: 'Shop now' })
      .expect(201);
    const id = created.body.data.id;
    expect(created.body.data.status).toBe('draft');
    expect(created.body.data.channel).toBe('email');

    const list = await agent.get('/v1/campaigns').set('X-Workspace-Id', ws.id).expect(200);
    expect(list.body.data).toHaveLength(1);

    const got = await agent.get(`/v1/campaigns/${id}`).set('X-Workspace-Id', ws.id).expect(200);
    expect(got.body.data.subject).toBe('Hi {{first_name}}');

    await agent
      .patch(`/v1/campaigns/${id}`)
      .set('X-Workspace-Id', ws.id)
      .send({ name: 'Winter sale (final)' })
      .expect(200);

    await agent.delete(`/v1/campaigns/${id}`).set('X-Workspace-Id', ws.id).expect(200);
    const after = await agent.get('/v1/campaigns').set('X-Workspace-Id', ws.id).expect(200);
    expect(after.body.data).toHaveLength(0);
  });

  test('empty-string optional fields are accepted (form-friendly)', async () => {
    const { agent } = await createUser();
    const ws = await createWorkspace(agent);
    const res = await agent
      .post('/v1/campaigns')
      .set('X-Workspace-Id', ws.id)
      .send({
        name: 'SMS blast',
        channel: 'sms',
        subject: '',
        segment_id: '',
        scheduled_for: '',
        body: 'Flash sale',
      })
      .expect(201);
    expect(res.body.data.subject).toBeNull();
    expect(res.body.data.segment_id).toBeNull();
  });

  test('campaigns are workspace-isolated', async () => {
    const a = await createUser();
    const wsA = await createWorkspace(a.agent);
    await a.agent
      .post('/v1/campaigns')
      .set('X-Workspace-Id', wsA.id)
      .send({ name: 'A-only', channel: 'email', subject: 's', body: 'b' })
      .expect(201);

    const b = await createUser();
    const wsB = await createWorkspace(b.agent);
    const list = await b.agent.get('/v1/campaigns').set('X-Workspace-Id', wsB.id).expect(200);
    expect(list.body.data).toHaveLength(0);
  });
});

describe('campaign send pipeline (inline)', () => {
  test('no segment → all consented, reachable customers each get one send', async () => {
    const { agent } = await createUser();
    const ws = await createWorkspace(agent);

    await makeCustomer(ws.id, { email: 'a@x.com' });
    await makeCustomer(ws.id, { email: 'b@x.com' });
    await makeCustomer(ws.id, { email: 'noconsent@x.com', marketing_consent: false });

    const c = await Campaign.create({
      workspace_id: ws.id,
      name: 'Broadcast',
      channel: 'email',
      subject: 'Hello {{first_name}}',
      body: 'Welcome to {{store_name}}',
      status: 'draft',
    });

    const summary = await campaignSendService.runInline(ws.id, c.id);
    expect(summary.status).toBe('sent');
    expect(summary.recipients_count).toBe(2); // 2 consented; no-consent excluded
    expect(summary.sent_count).toBe(2);
    expect(summary.failed_count).toBe(0);

    const sends = await CampaignSend.findAll({ where: { campaign_id: c.id } });
    expect(sends).toHaveLength(2);
    for (const s of sends) {
      expect(s.status).toBe('sent');
      expect(s.provider_message_id).toMatch(/^noop:/);
      expect(s.sent_at).toBeTruthy();
    }
  });

  test('re-running a campaign does not double-send (idempotent)', async () => {
    const { agent } = await createUser();
    const ws = await createWorkspace(agent);
    await makeCustomer(ws.id, { email: 'a@x.com' });

    const c = await Campaign.create({
      workspace_id: ws.id,
      name: 'Broadcast',
      channel: 'email',
      subject: 'Hi',
      body: 'Body',
      status: 'draft',
    });

    await campaignSendService.runInline(ws.id, c.id);
    await campaignSendService.runInline(ws.id, c.id);

    const sends = await CampaignSend.findAll({ where: { campaign_id: c.id } });
    expect(sends).toHaveLength(1); // unique (campaign_id, customer_id) held
  });

  test('static segment targets only its members', async () => {
    const { agent } = await createUser();
    const ws = await createWorkspace(agent);
    const inSeg = await makeCustomer(ws.id, { email: 'in@x.com' });
    await makeCustomer(ws.id, { email: 'out@x.com' });

    const seg = await CustomerSegment.create({
      workspace_id: ws.id,
      name: 'VIPs',
      type: 'static',
    });
    await CustomerSegmentMember.create({
      segment_id: seg.id,
      customer_id: inSeg.id,
      workspace_id: ws.id,
      added_at: new Date(),
    });

    const c = await Campaign.create({
      workspace_id: ws.id,
      name: 'VIP only',
      channel: 'email',
      subject: 'Hi',
      body: 'Body',
      segment_id: seg.id,
      status: 'draft',
    });

    const summary = await campaignSendService.runInline(ws.id, c.id);
    expect(summary.recipients_count).toBe(1);
    const sends = await CampaignSend.findAll({ where: { campaign_id: c.id } });
    expect(sends[0].recipient).toBe('in@x.com');
  });

  test('a customer opted in via the CRM API receives an all_customers broadcast', async () => {
    const { agent } = await createUser();
    const ws = await createWorkspace(agent);
    // Create through the real HTTP CRM path with marketing consent set.
    const created = await agent
      .post('/v1/customers')
      .set('X-Workspace-Id', ws.id)
      .send({ name: 'Opted In', email: 'optin@x.com', marketing_consent: true })
      .expect(201);
    expect(created.body.data.marketing_consent).toBe(true);
    // A second customer created without consent must be excluded.
    await agent
      .post('/v1/customers')
      .set('X-Workspace-Id', ws.id)
      .send({ name: 'No Consent', email: 'noconsent@x.com' })
      .expect(201);

    const c = await Campaign.create({
      workspace_id: ws.id,
      name: 'Everyone',
      channel: 'email',
      trigger: 'all_customers',
      subject: 'Hi',
      body: 'Body',
      status: 'draft',
    });
    const summary = await campaignSendService.runInline(ws.id, c.id);
    expect(summary.recipients_count).toBe(1); // only the consented customer
    expect(summary.sent_count).toBe(1);
  });

  test('all_customers trigger broadcasts to everyone, ignoring any segment', async () => {
    const { agent } = await createUser();
    const ws = await createWorkspace(agent);
    const inSeg = await makeCustomer(ws.id, { email: 'seg@x.com' });
    await makeCustomer(ws.id, { email: 'other1@x.com' });
    await makeCustomer(ws.id, { email: 'other2@x.com' });
    await makeCustomer(ws.id, { email: 'noconsent@x.com', marketing_consent: false });

    // A stale segment_id is present, but the all_customers trigger must ignore it.
    const seg = await CustomerSegment.create({ workspace_id: ws.id, name: 'VIPs', type: 'static' });
    await CustomerSegmentMember.create({
      segment_id: seg.id,
      customer_id: inSeg.id,
      workspace_id: ws.id,
      added_at: new Date(),
    });

    const c = await Campaign.create({
      workspace_id: ws.id,
      name: 'Everyone',
      channel: 'email',
      trigger: 'all_customers',
      subject: 'Hi',
      body: 'Body',
      segment_id: seg.id,
      status: 'draft',
    });

    const summary = await campaignSendService.runInline(ws.id, c.id);
    expect(summary.status).toBe('sent');
    expect(summary.recipients_count).toBe(3); // all 3 consented; segment + no-consent ignored
    expect(summary.sent_count).toBe(3);
  });

  test('SMS campaign uses phone and skips customers without one', async () => {
    const { agent } = await createUser();
    const ws = await createWorkspace(agent);
    await makeCustomer(ws.id, { email: 'a@x.com', phone: '+61400000001' });
    await makeCustomer(ws.id, { email: 'b@x.com', phone: null });

    const c = await Campaign.create({
      workspace_id: ws.id,
      name: 'SMS blast',
      channel: 'sms',
      body: '{{first_name}}, 20% off today',
      status: 'draft',
    });

    const summary = await campaignSendService.runInline(ws.id, c.id);
    expect(summary.recipients_count).toBe(1);
    const sends = await CampaignSend.findAll({ where: { campaign_id: c.id } });
    expect(sends[0].recipient).toBe('+61400000001');
  });

  test('empty audience finalizes as sent with zero recipients', async () => {
    const { agent } = await createUser();
    const ws = await createWorkspace(agent);
    const c = await Campaign.create({
      workspace_id: ws.id,
      name: 'Nobody',
      channel: 'email',
      subject: 'Hi',
      body: 'Body',
      status: 'draft',
    });
    const summary = await campaignSendService.runInline(ws.id, c.id);
    expect(summary.status).toBe('sent');
    expect(summary.recipients_count).toBe(0);
  });
});

describe('send endpoint + helpers', () => {
  test('POST /campaigns/:id/send returns 202 and enqueues', async () => {
    const { agent } = await createUser();
    const ws = await createWorkspace(agent);
    const created = await agent
      .post('/v1/campaigns')
      .set('X-Workspace-Id', ws.id)
      .send({ name: 'Go', channel: 'email', subject: 'Hi', body: 'Body' })
      .expect(201);
    await agent.post(`/v1/campaigns/${created.body.data.id}/send`).set('X-Workspace-Id', ws.id).expect(202);
  });

  test('all_customers campaign can be created and sent', async () => {
    const { agent } = await createUser();
    const ws = await createWorkspace(agent);
    const created = await agent
      .post('/v1/campaigns')
      .set('X-Workspace-Id', ws.id)
      .send({ name: 'Everyone', channel: 'email', trigger: 'all_customers', subject: 'Hi', body: 'Body' })
      .expect(201);
    expect(created.body.data.trigger).toBe('all_customers');
    await agent.post(`/v1/campaigns/${created.body.data.id}/send`).set('X-Workspace-Id', ws.id).expect(202);
  });

  test('email campaign without a subject cannot be sent', async () => {
    const { agent } = await createUser();
    const ws = await createWorkspace(agent);
    const created = await agent
      .post('/v1/campaigns')
      .set('X-Workspace-Id', ws.id)
      .send({ name: 'No subject', channel: 'email', body: 'Body' })
      .expect(201);
    await agent.post(`/v1/campaigns/${created.body.data.id}/send`).set('X-Workspace-Id', ws.id).expect(422);
  });

  test('personalize substitutes known vars and leaves unknown tokens intact', () => {
    const vars = __test.buildVars(
      { name: 'Mia Cheng', email: 'mia@x.com', phone: '+61' },
      'Northstar',
      'http://u',
    );
    const out = __test.personalize('Hi {{first_name}} at {{store_name}} — {{order_number}}', vars);
    expect(out).toBe('Hi Mia at Northstar — {{order_number}}');
  });

  test('isPermanent: 4xx (non-429) permanent, 5xx/429 transient', () => {
    expect(__test.isPermanent({ status: 400 })).toBe(true);
    expect(__test.isPermanent({ status: 429 })).toBe(false);
    expect(__test.isPermanent({ status: 503 })).toBe(false);
    expect(__test.isPermanent({})).toBe(false);
  });

  test('isPermanent understands each provider error shape', () => {
    expect(__test.isPermanent({ code: 400 })).toBe(true); // SendGrid
    expect(__test.isPermanent({ statusCode: 403 })).toBe(true); // generic
    expect(__test.isPermanent({ $metadata: { httpStatusCode: 400 } })).toBe(true); // SES v3
    expect(__test.isPermanent({ permanent: true, status: 200 })).toBe(true); // Postmark 2xx+ErrorCode
    expect(__test.isPermanent({ code: 'ECONNRESET' })).toBe(false); // network → retry
    expect(__test.isPermanent({ code: 500 })).toBe(false);
  });
});

// Regression tests for the send-pipeline hardening (atomic claim, exact-once
// counters, dispatch guards). See the campaign send service.
describe('campaign send hardening', () => {
  async function draftEmail(ws, over = {}) {
    return Campaign.create({
      workspace_id: ws.id,
      name: 'Promo',
      channel: 'email',
      subject: 'Hi',
      body: 'Body',
      trigger: 'manual',
      status: 'draft',
      ...over,
    });
  }

  test('re-delivering an already-sent recipient never double-counts', async () => {
    const { agent } = await createUser();
    const ws = await createWorkspace(agent);
    await makeCustomer(ws.id);
    const c = await draftEmail(ws);

    const [send] = await campaignSendService.prepare(ws.id, c.id);
    await campaignSendService.deliverOne(ws.id, send.id);
    // A stray retry of the same recipient must be a no-op, not a second send.
    await campaignSendService.deliverOne(ws.id, send.id);

    const row = await CampaignSend.findByPk(send.id);
    expect(row.status).toBe('sent');
    const camp = await Campaign.findByPk(c.id);
    expect(camp.sent_count).toBe(1);
    expect(camp.recipients_count).toBe(1);
  });

  test('markFailed is idempotent (failed_count counts a recipient once)', async () => {
    const { agent } = await createUser();
    const ws = await createWorkspace(agent);
    await makeCustomer(ws.id);
    const c = await draftEmail(ws);

    const [send] = await campaignSendService.prepare(ws.id, c.id);
    await campaignSendService.markFailed(ws.id, send.id, 'boom');
    await campaignSendService.markFailed(ws.id, send.id, 'boom again');

    const camp = await Campaign.findByPk(c.id);
    expect(camp.failed_count).toBe(1);
    expect((await CampaignSend.findByPk(send.id)).status).toBe('failed');
  });

  test('a delivered recipient already marked failed does not sit in both counters', async () => {
    const { agent } = await createUser();
    const ws = await createWorkspace(agent);
    await makeCustomer(ws.id);
    const c = await draftEmail(ws);

    const [send] = await campaignSendService.prepare(ws.id, c.id);
    await campaignSendService.markFailed(ws.id, send.id, 'boom');
    // A late success must not flip a terminal 'failed' row (guarded markSent).
    await campaignSendService.deliverOne(ws.id, send.id);

    const camp = await Campaign.findByPk(c.id);
    expect(camp.failed_count).toBe(1);
    expect(camp.sent_count).toBe(0);
  });

  test('a sent campaign cannot be re-dispatched', async () => {
    const { agent } = await createUser();
    const ws = await createWorkspace(agent);
    const c = await draftEmail(ws, { status: 'sent' });
    await agent.post(`/v1/campaigns/${c.id}/send`).set('X-Workspace-Id', ws.id).expect(409);
  });

  test('a second dispatch while sending is rejected', async () => {
    const { agent } = await createUser();
    const ws = await createWorkspace(agent);
    await makeCustomer(ws.id);
    const c = await draftEmail(ws);

    await agent.post(`/v1/campaigns/${c.id}/send`).set('X-Workspace-Id', ws.id).expect(202);
    const after = await Campaign.findByPk(c.id);
    expect(after.status).toBe('sending');
    // Second click: the campaign is already claimed for dispatch.
    await agent.post(`/v1/campaigns/${c.id}/send`).set('X-Workspace-Id', ws.id).expect(409);
  });
});

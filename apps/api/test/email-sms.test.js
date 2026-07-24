/**
 * Email/SMS provider abstraction + Twilio inbound STOP webhook.
 *
 * The adapters themselves can't be hit without live provider creds, so we
 * assert the registry wiring (switching providers is config-only) and the
 * Twilio signature + opt-out behaviour end-to-end.
 */
import crypto from 'node:crypto';
import request from 'supertest';
import { app } from '../src/app.js';
import { config } from '../src/lib/config.js';
import { sequelize } from '../src/db/connection.js';
import { db } from '../src/db/models/index.js';
import { __test as emailTest } from '../src/integrations/email/index.js';
import { validateTwilioSignature, isStopKeyword, isStartKeyword } from '../src/integrations/sms/index.js';
import { handleInboundSms } from '../src/modules/webhooks/twilio.handlers.js';
import { closeConnections, resetDb, createUser, createWorkspace } from './helpers.js';

const { Customer, BusinessSettings } = db;

async function resetAll() {
  await sequelize.query('DELETE FROM customers');
  await resetDb();
}
beforeEach(resetAll);
afterAll(closeConnections);

describe('email provider abstraction', () => {
  test('all three required providers + dev/test fallbacks are wired', () => {
    for (const p of ['sendgrid', 'postmark', 'ses', 'smtp', 'noop']) {
      expect(typeof emailTest.factories[p]).toBe('function');
    }
  });

  test('test env resolves to the no-op provider and returns a messageId', async () => {
    expect(emailTest.resolveProvider()).toBe('noop');
    const adapter = emailTest.getAdapter('noop');
    const { messageId } = await adapter.send({ to: 'x@y.com', subject: 's', html: '<p>h</p>', text: 't' });
    expect(messageId).toMatch(/^noop:/);
  });
});

describe('twilio signature + keywords', () => {
  // Reference implementation of Twilio's algorithm (sorted params appended
  // to the URL, HMAC-SHA1, base64) — independent of the impl under test.
  function sign(token, url, params) {
    let data = url;
    for (const k of Object.keys(params).sort()) data += k + params[k];
    return crypto.createHmac('sha1', token).update(Buffer.from(data, 'utf-8')).digest('base64');
  }

  const url = 'https://example.test/v1/webhooks/twilio/sms';
  const params = { From: '+61400000001', To: '+61480000000', Body: 'STOP', MessageSid: 'SM1' };

  test('accepts a valid signature, rejects tampering', () => {
    const sig = sign('tok', url, params);
    expect(validateTwilioSignature({ authToken: 'tok', signature: sig, url, params })).toBe(true);
    expect(
      validateTwilioSignature({ authToken: 'tok', signature: sig, url, params: { ...params, Body: 'hi' } }),
    ).toBe(false);
    expect(validateTwilioSignature({ authToken: 'wrong', signature: sig, url, params })).toBe(false);
    expect(validateTwilioSignature({ authToken: 'tok', signature: '', url, params })).toBe(false);
  });

  test('STOP/START keyword detection is case-insensitive', () => {
    for (const w of ['STOP', 'stop', ' Unsubscribe ', 'CANCEL', 'quit']) expect(isStopKeyword(w)).toBe(true);
    for (const w of ['START', 'yes', 'UNSTOP']) expect(isStartKeyword(w)).toBe(true);
    expect(isStopKeyword('hello')).toBe(false);
    expect(isStartKeyword('hello')).toBe(false);
  });
});

describe('inbound STOP handler', () => {
  async function makeCustomer(workspaceId, over = {}) {
    return Customer.create({
      workspace_id: workspaceId,
      name: 'Mia',
      email: `c${Math.round(Math.random() * 1e9)}@x.com`,
      phone: '+61400000009',
      marketing_consent: true,
      ...over,
    });
  }

  test('STOP sets unsubscribed_at across workspaces for that number', async () => {
    const a = await createUser();
    const wsA = await createWorkspace(a.agent);
    const b = await createUser();
    const wsB = await createWorkspace(b.agent);
    await makeCustomer(wsA.id, { phone: '+61400000009' });
    await makeCustomer(wsB.id, { phone: '+61400000009' });
    await makeCustomer(wsA.id, { phone: '+61999999999' }); // different number, untouched

    // No `to` → shared platform sender → platform-wide opt-out.
    const res = await handleInboundSms({ from: '+61400000009', body: 'STOP' });
    expect(res).toMatchObject({ action: 'unsubscribed', count: 2, scoped: false });

    const stopped = await Customer.findAll({ where: { phone: '+61400000009' } });
    expect(stopped.every((c) => c.unsubscribed_at)).toBe(true);
    const other = await Customer.findOne({ where: { phone: '+61999999999' } });
    expect(other.unsubscribed_at).toBeNull();
  });

  test('STOP to a workspace-owned number scopes the opt-out to that workspace', async () => {
    const a = await createUser();
    const wsA = await createWorkspace(a.agent);
    const b = await createUser();
    const wsB = await createWorkspace(b.agent);
    // Workspace A owns this sender; B does not.
    await BusinessSettings.update({ sms_sender_id: '+61480000001' }, { where: { workspace_id: wsA.id } });
    const inA = await makeCustomer(wsA.id, { phone: '+61400000009' });
    const inB = await makeCustomer(wsB.id, { phone: '+61400000009' });

    const res = await handleInboundSms({ from: '+61400000009', to: '+61480000001', body: 'STOP' });
    expect(res).toMatchObject({ action: 'unsubscribed', count: 1, scoped: true });

    expect((await Customer.findByPk(inA.id)).unsubscribed_at).toBeTruthy();
    expect((await Customer.findByPk(inB.id)).unsubscribed_at).toBeNull(); // other workspace untouched
  });

  test('START clears the opt-out', async () => {
    const a = await createUser();
    const ws = await createWorkspace(a.agent);
    await makeCustomer(ws.id, { phone: '+61400000009', unsubscribed_at: new Date() });
    const res = await handleInboundSms({ from: '+61400000009', body: 'start' });
    expect(res.action).toBe('resubscribed');
    const c = await Customer.findOne({ where: { phone: '+61400000009' } });
    expect(c.unsubscribed_at).toBeNull();
  });
});

describe('POST /v1/webhooks/twilio/sms', () => {
  const path = '/v1/webhooks/twilio/sms';

  function sign(url, params) {
    let data = url;
    for (const k of Object.keys(params).sort()) data += k + params[k];
    return crypto
      .createHmac('sha1', config.twilio.authToken)
      .update(Buffer.from(data, 'utf-8'))
      .digest('base64');
  }

  test('valid signature → 200 TwiML and customer unsubscribed', async () => {
    const a = await createUser();
    const ws = await createWorkspace(a.agent);
    await Customer.create({
      workspace_id: ws.id,
      name: 'Mia',
      email: 'mia@x.com',
      phone: '+61411111111',
      marketing_consent: true,
    });

    // Pin the URL the handler signs against so the proxy reconstruction
    // doesn't matter in the test harness.
    config.twilio.webhookUrl = `https://example.test${path}`;
    const params = { From: '+61411111111', To: '+61480000000', Body: 'STOP', MessageSid: 'SM2' };
    const sig = sign(config.twilio.webhookUrl, params);

    const res = await request(app)
      .post(path)
      .set('X-Twilio-Signature', sig)
      .type('form')
      .send(params)
      .expect(200);
    expect(res.headers['content-type']).toMatch(/xml/);
    expect(res.text).toMatch(/<Response>/);

    const c = await Customer.findOne({ where: { phone: '+61411111111' } });
    expect(c.unsubscribed_at).toBeTruthy();
    config.twilio.webhookUrl = '';
  });

  test('missing/invalid signature → 403', async () => {
    await request(app).post(path).type('form').send({ From: '+61411111111', Body: 'STOP' }).expect(403);
  });
});

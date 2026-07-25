/**
 * Staff CRUD with column-level encryption (Jira 9.1). Security-focused:
 * the API never returns plaintext TFN/bank details (only masked hints), the
 * values are genuinely encrypted at rest (not readable in the DB), decryption
 * is per-workspace, updates clear/replace correctly, and admin-only + tenancy.
 */
import { sequelize } from '../src/db/connection.js';
import { db } from '../src/db/models/index.js';
import { staffService } from '../src/modules/payroll/staff.service.js';
import { closeConnections, resetDb, createUser, createWorkspace } from './helpers.js';

const { StaffMember } = db;

async function resetAll() {
  await sequelize.query('DELETE FROM staff_members');
  await resetDb();
}

beforeEach(resetAll);
afterAll(closeConnections);

function h(ws) {
  return { 'X-Workspace-Id': ws.id };
}

async function setup() {
  const { agent } = await createUser();
  const ws = await createWorkspace(agent, { has_staff: true });
  return { agent, ws };
}

const base = {
  name: 'Maya Chen',
  email: 'maya@northstar.test',
  pay_basis: 'salary',
  pay_rate: 85000,
  tfn: '123456782',
  bank_bsb: '062-000',
  bank_account: '12345678',
};

describe('staff PII encryption', () => {
  test('create returns masked hints, never plaintext PII', async () => {
    const { agent, ws } = await setup();
    const res = await agent.post('/v1/staff').set(h(ws)).send(base).expect(201);
    const body = JSON.stringify(res.body);

    // No raw secret anywhere in the response.
    expect(body).not.toContain('123456782');
    expect(body).not.toContain('12345678');
    expect(res.body.data.tfn_masked).toBe('••••••782');
    expect(res.body.data.bank_account_masked).toBe('••••5678');
    expect(res.body.data.bank_bsb_masked).toBe('•••000');
    expect(res.body.data.has_tfn).toBe(true);
    expect(res.body.data.has_bank).toBe(true);
  });

  test('values are encrypted at rest (raw columns are unreadable)', async () => {
    const { agent, ws } = await setup();
    const res = await agent.post('/v1/staff').set(h(ws)).send(base).expect(201);
    const [rows] = await sequelize.query(
      'SELECT tfn_encrypted, bank_account_encrypted, tfn_last3, bank_account_last4 FROM staff_members WHERE id = ?',
      { replacements: [res.body.data.id] },
    );
    const row = rows[0];
    expect(row.tfn_encrypted).toMatch(/^v1\./); // ciphertext, not plaintext
    expect(row.tfn_encrypted).not.toContain('123456782');
    expect(row.bank_account_encrypted).not.toContain('12345678');
    // Only the short hint is stored in the clear.
    expect(row.tfn_last3).toBe('782');
    expect(row.bank_account_last4).toBe('5678');

    // Round-trips back to plaintext via the internal decrypt path.
    const decrypted = await staffService.getBankDetails(ws.id, res.body.data.id);
    expect(decrypted.tfn).toBe('123456782');
    expect(decrypted.account).toBe('12345678');
    expect(decrypted.bsb).toBe('062000');
  });

  test('the BSB separator is normalised to digits before encrypting', async () => {
    const { agent, ws } = await setup();
    const res = await agent
      .post('/v1/staff')
      .set(h(ws))
      .send({ ...base, bank_bsb: '062-000', bank_account: '12345678' })
      .expect(201);
    const decrypted = await staffService.getBankDetails(ws.id, res.body.data.id);
    expect(decrypted.bsb).toBe('062000');
    expect(decrypted.account).toBe('12345678');
  });
});

describe('staff CRUD', () => {
  test('create without PII → no secrets, has_tfn/has_bank false', async () => {
    const { agent, ws } = await setup();
    const res = await agent
      .post('/v1/staff')
      .set(h(ws))
      .send({ name: 'Jordan Ellis', pay_basis: 'hourly', pay_rate: 32.5, standard_hours: 76 })
      .expect(201);
    expect(res.body.data.has_tfn).toBe(false);
    expect(res.body.data.has_bank).toBe(false);
    expect(res.body.data.tfn_masked).toBeNull();
    expect(res.body.data.pay_basis).toBe('hourly');
  });

  test('update replaces the TFN and can clear bank details', async () => {
    const { agent, ws } = await setup();
    const created = await agent.post('/v1/staff').set(h(ws)).send(base).expect(201);
    const id = created.body.data.id;

    const updated = await agent.patch(`/v1/staff/${id}`).set(h(ws)).send({ tfn: '999888777' }).expect(200);
    expect(updated.body.data.tfn_masked).toBe('••••••777');
    expect((await staffService.getBankDetails(ws.id, id)).tfn).toBe('999888777');

    // Empty string clears the stored bank account.
    const cleared = await agent.patch(`/v1/staff/${id}`).set(h(ws)).send({ bank_account: '' }).expect(200);
    expect(cleared.body.data.has_bank).toBe(false);
    expect((await staffService.getBankDetails(ws.id, id)).account).toBeNull();
  });

  test('list + filter by status; soft-delete', async () => {
    const { agent, ws } = await setup();
    await agent.post('/v1/staff').set(h(ws)).send(base).expect(201);
    await agent
      .post('/v1/staff')
      .set(h(ws))
      .send({ name: 'Sam Rivera', pay_rate: 60000, status: 'inactive' })
      .expect(201);

    const all = await agent.get('/v1/staff').set(h(ws)).expect(200);
    expect(all.body.data).toHaveLength(2);
    const active = await agent.get('/v1/staff?status=active').set(h(ws)).expect(200);
    expect(active.body.data).toHaveLength(1);

    const id = all.body.data[0].id;
    await agent.delete(`/v1/staff/${id}`).set(h(ws)).expect(200);
    await agent.get(`/v1/staff/${id}`).set(h(ws)).expect(404);
  });

  test('invalid TFN is rejected (422)', async () => {
    const { agent, ws } = await setup();
    await agent
      .post('/v1/staff')
      .set(h(ws))
      .send({ ...base, tfn: 'abc' })
      .expect(422);
  });
});

describe('staff security — access + tenancy', () => {
  test('a member (non-admin) cannot access staff', async () => {
    const { agent: owner } = await createUser();
    const ws = await createWorkspace(owner, { has_staff: true });
    // Invite a second user as a plain member.
    const { agent: member, user } = await createUser();
    await sequelize.query(
      'INSERT INTO workspace_members (id, workspace_id, user_id, role, created_at, updated_at) VALUES (?, ?, ?, ?, NOW(), NOW())',
      { replacements: [`wm${Date.now()}`.padEnd(26, '0'), ws.id, user.id, 'member'] },
    );
    await member.get('/v1/staff').set(h(ws)).expect(403);
  });

  test('payroll module is gated on has_staff — a no-staff workspace gets 403 on every payroll surface', async () => {
    const { agent } = await createUser();
    const ws = await createWorkspace(agent); // helper default: has_staff false

    await agent.get('/v1/staff').set(h(ws)).expect(403);
    await agent.post('/v1/staff').set(h(ws)).send(base).expect(403);
    await agent.get('/v1/payruns').set(h(ws)).expect(403);
    await agent.get('/v1/super-contributions').set(h(ws)).expect(403);

    // Flipping has_staff on opens the module.
    await agent
      .patch('/v1/workspaces/business-settings')
      .set(h(ws))
      .send({ has_staff: true })
      .expect(200);
    await agent.get('/v1/staff').set(h(ws)).expect(200);
  });

  test('staff are workspace-isolated; encryption is per-workspace', async () => {
    const { agent, ws } = await setup();
    const { agent: agentB, ws: wsB } = await setup();
    const created = await agent.post('/v1/staff').set(h(ws)).send(base).expect(201);

    await agentB.get(`/v1/staff/${created.body.data.id}`).set(h(wsB)).expect(404);
    const listB = await agentB.get('/v1/staff').set(h(wsB)).expect(200);
    expect(listB.body.data).toHaveLength(0);

    // Workspace B's key cannot decrypt workspace A's ciphertext.
    const rowA = await StaffMember.findByPk(created.body.data.id);
    await expect(staffService.getBankDetails(wsB.id, created.body.data.id)).rejects.toBeTruthy();
    expect(rowA.tfn_encrypted).toBeTruthy();
  });
});

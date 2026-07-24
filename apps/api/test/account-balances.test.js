/**
 * ACC-102 — the Chart of Accounts now carries each account's all-time net
 * balance from posted journals (previously a "not computed" placeholder).
 */
import { app } from '../src/app.js';
import { closeConnections, resetDb, createUser, createWorkspace } from './helpers.js';

beforeEach(resetDb);
afterAll(closeConnections);

describe('chart of accounts balances', () => {
  test('every account exposes a numeric balance; a fresh chart is all zero', async () => {
    const { agent } = await createUser();
    const ws = await createWorkspace(agent);

    const res = await agent.get('/v1/accounts').set('X-Workspace-Id', ws.id).expect(200);
    expect(res.body.data.length).toBeGreaterThan(0);
    for (const a of res.body.data) {
      expect(typeof a.balance).toBe('number');
      expect(a.balance).toBe(0); // no journals posted yet
    }
  });
});

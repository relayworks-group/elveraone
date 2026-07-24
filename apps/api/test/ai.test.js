/**
 * AI product-copy + token budget (Jira 10.1 / 10.3). The LLM is stubbed via
 * __setMockResponder so we exercise the endpoint, the daily-budget guard, and
 * usage metering without a network call or a real key.
 */
import { sequelize } from '../src/db/connection.js';
import { db } from '../src/db/models/index.js';
import { __setMockResponder, __test } from '../src/integrations/llm/index.js';
import { closeConnections, resetDb, createUser, createWorkspace } from './helpers.js';

const { AiUsage } = db;
const h = (ws) => ({ 'X-Workspace-Id': ws.id });
const today = () => new Date().toISOString().slice(0, 10);

async function resetAll() {
  await sequelize.query('DELETE FROM ai_usage');
  await resetDb();
}
beforeEach(resetAll);
afterEach(() => __setMockResponder(null));
afterAll(closeConnections);

const COPY_RESPONSE = {
  json: {
    options: [
      { tone: 'professional', text: 'A compact desk lamp with adjustable warmth for focused work.' },
      { tone: 'casual', text: 'Light up your desk exactly how you like it.' },
      { tone: 'enthusiastic', text: 'Meet your new favourite desk companion — bright, cosy, brilliant.' },
    ],
    seo_tagline: 'Adjustable LED desk lamp for focus',
  },
  tokens: 420,
};

describe('AI product copy', () => {
  test('returns tone options + an SEO tagline and meters the tokens', async () => {
    const { agent } = await createUser();
    const ws = await createWorkspace(agent);
    __setMockResponder(() => COPY_RESPONSE);

    const res = await agent
      .post('/v1/ai/product-copy')
      .set(h(ws))
      .send({ name: 'Desk Lamp', category: 'Lighting' })
      .expect(200);

    expect(res.body.data.options).toHaveLength(3);
    expect(res.body.data.seo_tagline).toBe('Adjustable LED desk lamp for focus');

    // Usage recorded for today.
    const usage = await AiUsage.findOne({ where: { workspace_id: ws.id, usage_date: today() } });
    expect(Number(usage.total_tokens)).toBe(420);
    expect(Number(usage.calls)).toBe(1);
  });

  test('a workspace over its daily budget is refused with 429 (no LLM call)', async () => {
    const { agent } = await createUser();
    const ws = await createWorkspace(agent);
    // Pre-spend the whole default 100k budget.
    await AiUsage.create({ workspace_id: ws.id, usage_date: today(), total_tokens: 100000, calls: 5 });

    let called = false;
    __setMockResponder(() => {
      called = true;
      return COPY_RESPONSE;
    });

    await agent.post('/v1/ai/product-copy').set(h(ws)).send({ name: 'Desk Lamp' }).expect(429);
    expect(called).toBe(false); // budget check happens before the LLM call
  });

  test('GET /ai/usage reports today spend, budget, and remaining', async () => {
    const { agent } = await createUser();
    const ws = await createWorkspace(agent);
    await AiUsage.create({ workspace_id: ws.id, usage_date: today(), total_tokens: 1500, calls: 3 });

    const res = await agent.get('/v1/ai/usage').set(h(ws)).expect(200);
    expect(res.body.data).toEqual(expect.objectContaining({ used: 1500, budget: 100000, remaining: 98500 }));
  });
});

describe('LLM adapter', () => {
  test('parseJsonContent salvages JSON wrapped in prose / fences', () => {
    expect(__test.parseJsonContent('{"a":1}')).toEqual({ a: 1 });
    expect(__test.parseJsonContent('Here you go:\n```json\n{"a":2}\n```')).toEqual({ a: 2 });
    expect(() => __test.parseJsonContent('not json at all')).toThrow();
  });

  test('a provider default model exists for each supported provider', () => {
    expect(__test.DEFAULT_MODEL.anthropic).toMatch(/claude/);
    expect(__test.DEFAULT_MODEL.openai).toMatch(/gpt/);
  });
});

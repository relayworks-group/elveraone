/**
 * Media library + theme store catalogue.
 */
import {
  STORE_THEMES,
  THEME_CATEGORIES,
  themeHomeSections,
  validateThemeCatalogue,
  SectionDocumentSchema,
} from '@elvera/shared';
import { sequelize } from '../src/db/connection.js';
import { closeConnections, resetDb, createUser, createWorkspace } from './helpers.js';

async function resetAll() {
  await sequelize.query('DELETE FROM media_assets');
  await resetDb();
}

beforeEach(resetAll);
afterAll(closeConnections);

describe('theme store catalogue', () => {
  test('all 22 themes validate (tokens + announcement) and cover real categories', () => {
    expect(STORE_THEMES).toHaveLength(22);
    expect(() => validateThemeCatalogue()).not.toThrow();
    for (const t of STORE_THEMES) {
      expect(THEME_CATEGORIES).toContain(t.cat);
    }
  });

  test('every theme’s curated home composition is a valid section document', () => {
    for (const t of STORE_THEMES) {
      const res = SectionDocumentSchema.safeParse(themeHomeSections(t));
      expect(res.success).toBe(true);
    }
  });

  test('compositions get fresh ids on every expansion', () => {
    const a = themeHomeSections(STORE_THEMES[0]);
    const b = themeHomeSections(STORE_THEMES[0]);
    expect(a[0].id).not.toBe(b[0].id);
  });
});

describe('media library API', () => {
  async function setup() {
    const { agent } = await createUser();
    const ws = await createWorkspace(agent);
    return { agent, ws };
  }

  const asset = {
    name: 'hero-shot',
    url: 'https://cdn.example.com/workspaces/x/store/abc.webp',
    key: 'workspaces/x/store/abc.webp',
    content_type: 'image/webp',
    size: 123456,
    width: 1600,
    height: 900,
  };

  test('create → list → rename → delete lifecycle', async () => {
    const { agent, ws } = await setup();

    const created = await agent.post('/v1/media').set('X-Workspace-Id', ws.id).send(asset).expect(201);
    const id = created.body.data.id;

    const list = await agent.get('/v1/media').set('X-Workspace-Id', ws.id).expect(200);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0].name).toBe('hero-shot');

    await agent.patch(`/v1/media/${id}`).set('X-Workspace-Id', ws.id).send({ name: 'banner' }).expect(200);

    const search = await agent.get('/v1/media?q=banner').set('X-Workspace-Id', ws.id).expect(200);
    expect(search.body.data).toHaveLength(1);

    await agent.delete(`/v1/media/${id}`).set('X-Workspace-Id', ws.id).expect(200);
    const after = await agent.get('/v1/media').set('X-Workspace-Id', ws.id).expect(200);
    expect(after.body.data).toHaveLength(0);
  });

  test('media is workspace-isolated', async () => {
    const a = await setup();
    const b = await setup();
    await a.agent.post('/v1/media').set('X-Workspace-Id', a.ws.id).send(asset).expect(201);

    const bList = await b.agent.get('/v1/media').set('X-Workspace-Id', b.ws.id).expect(200);
    expect(bList.body.data).toHaveLength(0);
  });
});

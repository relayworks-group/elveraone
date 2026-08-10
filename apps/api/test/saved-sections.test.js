/**
 * Saved / reusable storefront sections (EPIC 13.11).
 *
 * The two properties that matter here are workspace isolation and clone
 * semantics: a saved section must be invisible to other workspaces, and
 * inserting one must produce a copy that shares no identity with the
 * stored original.
 */
import request from 'supertest';
import { sectionDefaults } from '@elvera/shared';
import { app } from '../src/app.js';
import { sequelize } from '../src/db/connection.js';
import { db } from '../src/db/models/index.js';
import { closeConnections, resetDb, createUser, createWorkspace } from './helpers.js';

const { SavedSection } = db;

async function resetAll() {
  for (const t of ['saved_sections', 'store_page_versions', 'store_pages']) {
    await sequelize.query(`DELETE FROM ${t}`);
  }
  await resetDb();
}

beforeEach(resetAll);
afterAll(closeConnections);

function save(agent, wsId, body) {
  return agent.post('/v1/storefront/sections').set('X-Workspace-Id', wsId).send(body);
}

describe('saved sections', () => {
  test('save, list, rename and delete', async () => {
    const { agent } = await createUser();
    const ws = await createWorkspace(agent);

    const created = await save(agent, ws.id, {
      name: 'Brand promise row',
      section: sectionDefaults('multicolumn'),
    }).expect(201);

    expect(created.body.data.name).toBe('Brand promise row');
    // Denormalised so the picker can group without parsing every blob.
    expect(created.body.data.section_type).toBe('multicolumn');
    const id = created.body.data.id;

    const list = await agent.get('/v1/storefront/sections').set('X-Workspace-Id', ws.id).expect(200);
    expect(list.body.data).toHaveLength(1);

    const filtered = await agent
      .get('/v1/storefront/sections?section_type=faq')
      .set('X-Workspace-Id', ws.id)
      .expect(200);
    expect(filtered.body.data).toHaveLength(0);

    await agent
      .patch(`/v1/storefront/sections/${id}`)
      .set('X-Workspace-Id', ws.id)
      .send({ name: 'Value props' })
      .expect(200);
    const renamed = await agent.get('/v1/storefront/sections').set('X-Workspace-Id', ws.id).expect(200);
    expect(renamed.body.data[0].name).toBe('Value props');

    await agent.delete(`/v1/storefront/sections/${id}`).set('X-Workspace-Id', ws.id).expect(200);
    const empty = await agent.get('/v1/storefront/sections').set('X-Workspace-Id', ws.id).expect(200);
    expect(empty.body.data).toHaveLength(0);
  });

  test('the payload is held to the same section schema as a page', async () => {
    const { agent } = await createUser();
    const ws = await createWorkspace(agent);

    // A product_grid allows no inner blocks — the page editor rejects this,
    // and so must the library.
    await save(agent, ws.id, {
      name: 'Bad',
      section: { ...sectionDefaults('product_grid'), blocks: [{ type: 'heading', text: 'Nope' }] },
    }).expect(422);

    await save(agent, ws.id, { name: 'Bad', section: { type: 'not_a_section_type' } }).expect(422);
    await save(agent, ws.id, { name: '', section: sectionDefaults('faq') }).expect(422);
  });

  test('instantiate clones — the copy shares no ids with the saved original', async () => {
    const { agent } = await createUser();
    const ws = await createWorkspace(agent);

    // Columns exercise the deepest case: children live under settings.cols.
    const created = await save(agent, ws.id, {
      name: 'Three-up',
      section: sectionDefaults('columns'),
    }).expect(201);
    const id = created.body.data.id;

    const first = await agent
      .post(`/v1/storefront/sections/${id}/instantiate`)
      .set('X-Workspace-Id', ws.id)
      .expect(200);
    const second = await agent
      .post(`/v1/storefront/sections/${id}/instantiate`)
      .set('X-Workspace-Id', ws.id)
      .expect(200);

    const a = first.body.data;
    const b = second.body.data;

    // Fresh ULIDs at every level, and no tmp- ids leaking out of the editor.
    expect(a.id).not.toBe(b.id);
    expect(a.id).not.toMatch(/^tmp-/);
    const idsOf = (s) => s.settings.cols.flatMap((c) => c.blocks.map((x) => x.id));
    const aIds = idsOf(a);
    const bIds = idsOf(b);
    expect(aIds.length).toBeGreaterThan(0);
    expect(aIds.every((x) => !String(x).startsWith('tmp-'))).toBe(true);
    expect(aIds.some((x) => bIds.includes(x))).toBe(false);

    // The stored original keeps no ids at all, so it can never collide.
    const row = await SavedSection.findByPk(id);
    expect(row.section.id).toBeUndefined();
    expect(row.section.settings.cols.every((c) => c.blocks.every((x) => x.id === undefined))).toBe(true);

    // Content survives the clone.
    expect(a.type).toBe('columns');
    expect(a.settings.cols).toHaveLength(3);
  });

  test('editing an inserted copy does not touch the saved original', async () => {
    const { agent } = await createUser();
    const ws = await createWorkspace(agent);

    const created = await save(agent, ws.id, {
      name: 'Hero',
      section: sectionDefaults('hero'),
    }).expect(201);
    const savedId = created.body.data.id;

    const inst = await agent
      .post(`/v1/storefront/sections/${savedId}/instantiate`)
      .set('X-Workspace-Id', ws.id)
      .expect(200);
    const copy = inst.body.data;
    copy.blocks.find((b) => b.type === 'heading').text = 'Edited on the page';

    const page = await agent
      .post('/v1/storefront/pages')
      .set('X-Workspace-Id', ws.id)
      .send({ page_type: 'home', title: 'Home', blocks: [copy] })
      .expect(201);
    expect(page.body.data.blocks[0].blocks.find((b) => b.type === 'heading').text).toBe(
      'Edited on the page',
    );

    // The library entry is untouched.
    const again = await agent
      .post(`/v1/storefront/sections/${savedId}/instantiate`)
      .set('X-Workspace-Id', ws.id)
      .expect(200);
    expect(again.body.data.blocks.find((b) => b.type === 'heading').text).toBe('A bold headline');
  });

  test('saved sections are invisible to another workspace', async () => {
    const { agent: ownerAgent } = await createUser();
    const ownerWs = await createWorkspace(ownerAgent);
    const created = await save(ownerAgent, ownerWs.id, {
      name: 'Private',
      section: sectionDefaults('faq'),
    }).expect(201);
    const id = created.body.data.id;

    const { agent: otherAgent } = await createUser();
    const otherWs = await createWorkspace(otherAgent);

    // Not in their list...
    const list = await otherAgent
      .get('/v1/storefront/sections')
      .set('X-Workspace-Id', otherWs.id)
      .expect(200);
    expect(list.body.data).toHaveLength(0);

    // ...and indistinguishable from a section that does not exist.
    await otherAgent
      .patch(`/v1/storefront/sections/${id}`)
      .set('X-Workspace-Id', otherWs.id)
      .send({ name: 'Stolen' })
      .expect(404);
    await otherAgent
      .post(`/v1/storefront/sections/${id}/instantiate`)
      .set('X-Workspace-Id', otherWs.id)
      .expect(404);
    await otherAgent.delete(`/v1/storefront/sections/${id}`).set('X-Workspace-Id', otherWs.id).expect(404);

    // Claiming the owner's workspace id without membership is a flat 403.
    await otherAgent.get('/v1/storefront/sections').set('X-Workspace-Id', ownerWs.id).expect(403);

    // The original survived all of that.
    expect(await SavedSection.count({ where: { workspace_id: ownerWs.id } })).toBe(1);
  });

  test('unauthenticated requests are rejected', async () => {
    await request(app).get('/v1/storefront/sections').expect(401);
  });
});

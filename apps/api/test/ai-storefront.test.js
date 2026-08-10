/**
 * AI storefront edit (Jira 10.2), rebuilt on the SECTION model. The endpoint is
 * a validated transform: it takes the editor's current sections + an
 * instruction, asks the (stubbed) LLM for one action, builds each section from
 * the section defaults + validates against SectionInputSchema, and RETURNS the
 * new section list (no persistence — the editor injects it). Malformed /
 * out-of-allowlist actions are rejected and nothing changes.
 */
import { sectionDefaults } from '@elvera/shared';
import { sequelize } from '../src/db/connection.js';
import { __setMockResponder } from '../src/integrations/llm/index.js';
import { storePageService } from '../src/modules/storefront/store-page.service.js';
import { closeConnections, resetDb, createUser, createWorkspace } from './helpers.js';

const h = (ws) => ({ 'X-Workspace-Id': ws.id });
const HERO = { ...sectionDefaults('hero'), id: 'sec_hero_0000000000000001' };
const FAQ = { ...sectionDefaults('faq'), id: 'sec_faq_00000000000000001' };
const headingText = (section) => section.blocks.find((b) => b.type === 'heading')?.text;

async function resetAll() {
  for (const t of ['store_page_versions', 'store_pages', 'ai_usage']) {
    await sequelize.query(`DELETE FROM ${t}`);
  }
  await resetDb();
}
beforeEach(resetAll);
afterEach(() => __setMockResponder(null));
afterAll(closeConnections);

async function setup() {
  const { agent } = await createUser();
  const ws = await createWorkspace(agent);
  await storePageService.create(ws.id, { page_type: 'home', title: 'Home', blocks: [], is_published: true });
  const page = (await storePageService.list(ws.id, {})).data.find((p) => p.page_type === 'home');
  return { agent, ws, pageId: page.id };
}

const mock = (json) => __setMockResponder(() => ({ json, tokens: 150 }));
const edit = (agent, ws, pageId, body) =>
  agent
    .post('/v1/ai/storefront-edit')
    .set(h(ws))
    .send({ page_id: pageId, instruction: 'x', ...body });

describe('AI storefront edit (sections)', () => {
  test('set_sections composes a full page of valid sections and drops invalid ones', async () => {
    const { agent, ws, pageId } = await setup();
    mock({
      action: 'set_sections',
      summary: 'Redesigned the home page',
      sections: [
        { type: 'hero', heading: 'Welcome', subheading: 'Great goods', cta_label: 'Shop', cta_url: '/' },
        { type: 'multicolumn', heading: 'Why us', items: [{ title: 'Fast', body: 'Quick shipping' }] },
        { type: 'faq', items: [{ question: 'Ship?', answer: 'Yes' }] },
        { type: 'not_a_section', heading: 'x' },
      ],
    });

    const res = await edit(agent, ws, pageId, { blocks: [HERO] }).expect(200);
    expect(res.body.data.applied).toBe('set_sections');
    expect(res.body.data.blocks.map((s) => s.type)).toEqual(['hero', 'multicolumn', 'faq']);
    expect(headingText(res.body.data.blocks[0])).toBe('Welcome'); // hero copy in the heading block
    expect(res.body.data.blocks[1].settings.heading).toBe('Why us'); // multicolumn heading in settings
    expect(res.body.data.blocks[2].blocks[0]).toEqual(
      expect.objectContaining({ type: 'faq_item', q: 'Ship?', a: 'Yes' }),
    );
  });

  test('add_section appends a valid section', async () => {
    const { agent, ws, pageId } = await setup();
    mock({ action: 'add_section', section: { type: 'newsletter', heading: 'Join us' } });

    const res = await edit(agent, ws, pageId, { blocks: [HERO] }).expect(200);
    expect(res.body.data.blocks).toHaveLength(2);
    expect(res.body.data.blocks[1].type).toBe('newsletter');
    expect(res.body.data.blocks[1].settings.heading).toBe('Join us');
  });

  test('add_section honours the editor cursor and clamps a stale index', async () => {
    const { agent, ws, pageId } = await setup();

    mock({ action: 'add_section', section: { type: 'newsletter', heading: 'Join us' } });
    let res = await edit(agent, ws, pageId, { blocks: [HERO, FAQ], insert_at: 1 }).expect(200);
    expect(res.body.data.blocks.map((s) => s.type)).toEqual(['hero', 'newsletter', 'faq']);

    // An index made stale by an edit that raced the LLM call appends
    // rather than throwing — losing the position beats losing the section.
    mock({ action: 'add_section', section: { type: 'newsletter' } });
    res = await edit(agent, ws, pageId, { blocks: [HERO, FAQ], insert_at: 99 }).expect(200);
    expect(res.body.data.blocks.map((s) => s.type)).toEqual(['hero', 'faq', 'newsletter']);
  });

  test('generates a columns section with one column per item', async () => {
    const { agent, ws, pageId } = await setup();
    mock({
      action: 'add_section',
      section: {
        type: 'columns',
        heading: 'Why us',
        items: [
          { title: 'Fast', body: 'Ships in 24h' },
          { title: 'Safe', body: 'Stripe checkout' },
          { title: 'Loved', body: '4.9 stars' },
        ],
      },
    });

    const res = await edit(agent, ws, pageId, { blocks: [HERO], insert_at: 0 }).expect(200);
    const cols = res.body.data.blocks[0];
    expect(cols.type).toBe('columns');
    expect(cols.settings.cols).toHaveLength(3);
    expect(cols.settings.columns).toBe(3);
    expect(cols.settings.cols[0].blocks.map((b) => b.text)).toEqual(['Fast', 'Ships in 24h']);
  });

  test('a malformed action with insert_at still changes nothing', async () => {
    const { agent, ws, pageId } = await setup();

    mock({ action: 'nuke_everything', insert_at: 0 });
    await edit(agent, ws, pageId, { blocks: [HERO, FAQ], insert_at: 0 }).expect(422);

    mock({ action: 'add_section', section: { type: 'malware' } });
    await edit(agent, ws, pageId, { blocks: [HERO, FAQ], insert_at: 1 }).expect(422);

    // The stored page never had the working document written to it anyway,
    // and nothing partial leaked through.
    const page = await agent.get(`/v1/storefront/pages/${pageId}`).set(h(ws)).expect(200);
    expect(page.body.data.blocks.every((s) => s.type !== 'malware')).toBe(true);
  });

  test('update_section edits the targeted section in place', async () => {
    const { agent, ws, pageId } = await setup();
    mock({ action: 'update_section', section_id: HERO.id, heading: 'New headline' });

    const res = await edit(agent, ws, pageId, { blocks: [HERO, FAQ] }).expect(200);
    const hero = res.body.data.blocks.find((s) => s.id === HERO.id);
    expect(headingText(hero)).toBe('New headline');
    expect(res.body.data.blocks).toHaveLength(2); // FAQ untouched
  });

  test('remove_section drops it', async () => {
    const { agent, ws, pageId } = await setup();
    mock({ action: 'remove_section', section_id: FAQ.id });
    const res = await edit(agent, ws, pageId, { blocks: [HERO, FAQ] }).expect(200);
    expect(res.body.data.blocks.map((s) => s.id)).toEqual([HERO.id]);
  });

  test('reorder_sections — full and partial', async () => {
    const { agent, ws, pageId } = await setup();
    mock({ action: 'reorder_sections', order: [FAQ.id, HERO.id] });
    let res = await edit(agent, ws, pageId, { blocks: [HERO, FAQ] }).expect(200);
    expect(res.body.data.blocks.map((s) => s.id)).toEqual([FAQ.id, HERO.id]);

    mock({ action: 'reorder_sections', order: [FAQ.id] }); // partial
    res = await edit(agent, ws, pageId, { blocks: [HERO, FAQ] }).expect(200);
    expect(res.body.data.blocks.map((s) => s.id)).toEqual([FAQ.id, HERO.id]);
  });

  test('rejects out-of-allowlist / invalid type / ghost section / empty redesign', async () => {
    const { agent, ws, pageId } = await setup();

    mock({ action: 'delete_everything' });
    await edit(agent, ws, pageId, { blocks: [HERO] }).expect(422);

    mock({ action: 'add_section', section: { type: 'malware' } });
    await edit(agent, ws, pageId, { blocks: [HERO] }).expect(422);

    mock({ action: 'update_section', section_id: 'NOPE', heading: 'x' });
    await edit(agent, ws, pageId, { blocks: [HERO] }).expect(422);

    mock({ action: 'set_sections', sections: [{ type: 'bad' }] });
    await edit(agent, ws, pageId, { blocks: [HERO] }).expect(422);
  });
});

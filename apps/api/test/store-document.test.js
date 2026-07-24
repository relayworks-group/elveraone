/**
 * Storefront document model — schema, legacy conversion, and the wiring
 * that carries a section document from the editor through the API to the
 * public surface (plus the newsletter/contact endpoints that make the
 * engagement sections real).
 */
import request from 'supertest';
import {
  SECTION_TYPES,
  SectionDocumentSchema,
  sectionDefaults,
  normalizeDocument,
  THEME_PRESETS,
  ThemeSchema,
} from '@elvera/shared';
import { app } from '../src/app.js';
import { sequelize } from '../src/db/connection.js';
import { db } from '../src/db/models/index.js';
import { closeConnections, resetDb, createUser, createWorkspace } from './helpers.js';

const { Workspace, Customer, CustomerInteraction } = db;

async function resetAll() {
  for (const t of ['customer_interactions', 'customers', 'store_page_versions', 'store_pages']) {
    await sequelize.query(`DELETE FROM ${t}`);
  }
  await resetDb();
}

beforeEach(resetAll);
afterAll(closeConnections);

describe('document schema', () => {
  test('every section type’s factory output validates', () => {
    const doc = SECTION_TYPES.map((t) => sectionDefaults(t));
    const res = SectionDocumentSchema.safeParse(doc);
    expect(res.success).toBe(true);
  });

  test('all six theme presets validate against ThemeSchema', () => {
    for (const p of THEME_PRESETS) {
      const res = ThemeSchema.safeParse(p.theme);
      expect(res.success).toBe(true);
    }
  });

  test('a section rejects inner blocks it does not allow', () => {
    const bad = { ...sectionDefaults('product_grid'), blocks: [{ type: 'heading', text: 'Nope' }] };
    expect(SectionDocumentSchema.safeParse([bad]).success).toBe(false);
  });

  test('normalizeDocument upgrades every legacy block type', () => {
    const legacy = [
      { id: 'a', type: 'hero', data: { heading: 'Hi', cta_label: 'Go', cta_url: '/x' } },
      { id: 'b', type: 'products', data: { heading: 'Grid', product_ids: ['01X'], columns: 3, limit: 6 } },
      { id: 'c', type: 'categories', data: { category_ids: [] } },
      { id: 'd', type: 'text', data: { heading: 'T', body: 'B' } },
      { id: 'e', type: 'image_text', data: { heading: 'T', image_position: 'right' } },
      { id: 'f', type: 'features', data: { items: [{ icon: 'truck', title: 'X', body: 'Y' }] } },
      { id: 'g', type: 'featured_product', data: { product_id: '01X' } },
      { id: 'h', type: 'faq', data: { items: [{ question: 'Q', answer: 'A' }] } },
      { id: 'i', type: 'hotspot_image', data: { image: '', hotspots: [] } },
    ];
    const doc = normalizeDocument(legacy);
    expect(doc.map((s) => s.type)).toEqual([
      'hero',
      'product_grid',
      'collection_list',
      'rich_text',
      'image_text',
      'multicolumn',
      'featured_product',
      'faq',
      'hotspot_image',
    ]);
    // Manual product picks survive the conversion.
    expect(doc[1].settings.source).toBe('manual');
    expect(doc[1].settings.product_ids).toEqual(['01X']);
    // Hero copy became inner blocks.
    expect(doc[0].blocks.map((b) => b.type)).toEqual(['heading', 'button']);
    // Section nodes pass through untouched.
    const section = sectionDefaults('newsletter');
    expect(normalizeDocument([section])[0].type).toBe('newsletter');
  });
});

describe('section document through the API', () => {
  test('save a section page, read it back on the public surface with minted ids', async () => {
    const { agent, ws, slug } = await setupStore();

    const doc = [sectionDefaults('hero'), sectionDefaults('product_grid')];
    const createRes = await agent
      .post('/v1/storefront/pages')
      .set('X-Workspace-Id', ws.id)
      .send({ page_type: 'home', title: 'Home', blocks: doc })
      .expect(201);

    const saved = createRes.body.data.blocks;
    expect(saved).toHaveLength(2);
    // tmp- ids from the editor were replaced with real ULIDs, nested too.
    expect(saved[0].id).not.toMatch(/^tmp-/);
    expect(saved[0].blocks.every((b) => !String(b.id).startsWith('tmp-'))).toBe(true);
    expect(saved[0].settings).toBeDefined();

    const pub = await request(app).get('/v1/public/pages/home').set('X-Storefront-Slug', slug).expect(200);
    expect(pub.body.data.blocks[0].type).toBe('hero');
    expect(pub.body.data.blocks[1].settings.count).toBe(8);
  });

  test('editing a published page surfaces immediately — the read cache is busted', async () => {
    const { agent, ws, slug } = await setupStore();

    // A custom page, published, with one section.
    const created = await agent
      .post('/v1/storefront/pages')
      .set('X-Workspace-Id', ws.id)
      .send({ page_type: 'custom', title: 'About', slug: 'about', blocks: [sectionDefaults('rich_text')] })
      .expect(201);
    const pageId = created.body.data.id;

    // Visitor reads it once — this populates the brief public read cache.
    let pub = await request(app)
      .get('/v1/public/pages/custom?slug=about')
      .set('X-Storefront-Slug', slug)
      .expect(200);
    expect(pub.body.data.blocks).toHaveLength(1);

    // Merchant edits the live page, adding a section.
    await agent
      .patch(`/v1/storefront/pages/${pageId}`)
      .set('X-Workspace-Id', ws.id)
      .send({ blocks: [sectionDefaults('rich_text'), sectionDefaults('faq')] })
      .expect(200);

    // The edit is visible on the very next read, not after the TTL.
    pub = await request(app)
      .get('/v1/public/pages/custom?slug=about')
      .set('X-Storefront-Slug', slug)
      .expect(200);
    expect(pub.body.data.blocks).toHaveLength(2);
    expect(pub.body.data.blocks[1].type).toBe('faq');
  });

  test('theme + chrome round-trip through settings to the public projection', async () => {
    const { agent, ws, slug } = await setupStore();
    const theme = THEME_PRESETS[1].theme; // Vertex

    await agent
      .patch('/v1/storefront/settings')
      .set('X-Workspace-Id', ws.id)
      .send({
        theme,
        announcement: { enabled: true, messages: ['Free shipping over $50'], href: '', scheme: 's3' },
        storefront_header: {
          sticky: true,
          showSearch: true,
          showCart: true,
          menu: [{ label: 'Shop', href: '/' }],
        },
      })
      .expect(200);

    const pub = await request(app).get(`/v1/public/stores/${slug}`).expect(200);
    expect(pub.body.data.settings.theme.headingFont).toBe('Space Grotesk');
    expect(pub.body.data.settings.announcement.enabled).toBe(true);
    expect(pub.body.data.settings.storefront_header.menu).toHaveLength(1);
  });

  test('a theme staged on a working version stays off the live store until published', async () => {
    const { agent, ws, slug } = await setupStore();

    // Home page exists with default (no) theme on the live store.
    const homeRes = await agent
      .post('/v1/storefront/pages')
      .set('X-Workspace-Id', ws.id)
      .send({ page_type: 'home', title: 'Home', blocks: [sectionDefaults('hero')] })
      .expect(201);
    const homeId = homeRes.body.data.id;

    // Stage a working version carrying a Vertex theme as chrome.
    const vertex = THEME_PRESETS[1].theme;
    const verRes = await agent
      .post(`/v1/storefront/pages/${homeId}/versions`)
      .set('X-Workspace-Id', ws.id)
      .send({
        name: 'Vertex redesign',
        chrome: { theme: vertex, announcement: null, storefront_header: null, storefront_footer: null },
      })
      .expect(201);
    const versionId = verRes.body.data.id;
    expect(verRes.body.data.chrome.theme.headingFont).toBe('Space Grotesk');

    // Live store is UNCHANGED — no settings row written, so no theme.
    let pub = await request(app).get(`/v1/public/stores/${slug}`).expect(200);
    expect(pub.body.data.settings?.theme ?? null).toBeNull();

    // Publishing the version takes its chrome live.
    await agent
      .post(`/v1/storefront/pages/${homeId}/versions/${versionId}/publish`)
      .set('X-Workspace-Id', ws.id)
      .expect(200);

    pub = await request(app).get(`/v1/public/stores/${slug}`).expect(200);
    expect(pub.body.data.settings.theme.headingFont).toBe('Space Grotesk');
  });
});

describe('engagement endpoints', () => {
  test('newsletter subscribe creates a tagged customer, idempotently', async () => {
    const { ws, slug } = await setupStore();

    await request(app)
      .post(`/v1/public/stores/${slug}/newsletter`)
      .send({ email: 'Fan@Example.com' })
      .expect(201);
    await request(app)
      .post(`/v1/public/stores/${slug}/newsletter`)
      .send({ email: 'fan@example.com' })
      .expect(201);

    const customers = await Customer.findAll({ where: { workspace_id: ws.id } });
    expect(customers).toHaveLength(1);
    expect(customers[0].email).toBe('fan@example.com');
    expect(customers[0].tags).toContain('newsletter');
  });

  test('contact form logs an inbound note on the customer timeline', async () => {
    const { ws, slug } = await setupStore();

    await request(app)
      .post(`/v1/public/stores/${slug}/contact`)
      .send({ fields: { Name: 'Jane', Email: 'jane@example.com', Message: 'Do you ship to NZ?' } })
      .expect(201);

    const customer = await Customer.findOne({ where: { workspace_id: ws.id, email: 'jane@example.com' } });
    expect(customer).toBeTruthy();
    const note = await CustomerInteraction.findOne({ where: { customer_id: customer.id } });
    expect(note.type).toBe('note');
    expect(note.direction).toBe('inbound');
    expect(note.body).toContain('Do you ship to NZ?');
  });
});

async function setupStore() {
  const { agent } = await createUser();
  const ws = await createWorkspace(agent);
  const workspace = await Workspace.findByPk(ws.id);
  return { agent, ws, slug: workspace.slug };
}

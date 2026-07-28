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
  RichTextDocSchema,
  plainToRichDoc,
  richTextToPlain,
  resolveSection,
  sectionVisibility,
  isSectionVisible,
  deviceVisibilityClass,
  alignOverrideClass,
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

  // ─── EPIC 13 additions ───

  test('a section saved before responsive/visibility existed still parses', () => {
    // Exactly what a pre-EPIC-13 row looks like: no `responsive`, no
    // `visibility`. Additive fields must default, not reject.
    const old = {
      id: '01HZZ',
      type: 'hero',
      scheme: 's1',
      padTop: 56,
      padBottom: 56,
      width: 'boxed',
      hidden: false,
      settings: {
        align: 'center',
        verticalAlign: 'middle',
        minH: 440,
        image: '',
        overlay: 45,
        layout: 'center',
      },
      blocks: [],
    };
    const res = SectionDocumentSchema.safeParse([old]);
    expect(res.success).toBe(true);
    expect(res.data[0].responsive).toEqual({});
    expect(res.data[0].visibility.devices).toEqual(['mobile', 'tablet', 'desktop']);
    expect(res.data[0].visibility.audience).toBe('all');
  });

  test('a columns section validates its nested column children', () => {
    const ok = sectionDefaults('columns');
    expect(SectionDocumentSchema.safeParse([ok]).success).toBe(true);

    // A slide belongs to a slideshow, not a column.
    const bad = structuredClone(ok);
    bad.settings.cols[0].blocks = [{ type: 'slide', heading: 'Nope' }];
    expect(SectionDocumentSchema.safeParse([bad]).success).toBe(false);

    // The schema requires 2-4 columns.
    const tooFew = structuredClone(ok);
    tooFew.settings.cols = [{ blocks: [] }];
    expect(SectionDocumentSchema.safeParse([tooFew]).success).toBe(false);
  });

  test('resolveSection layers mobile overrides over the desktop base', () => {
    const s = {
      ...sectionDefaults('hero'),
      scheme: 's1',
      padTop: 56,
      responsive: { mobile: { scheme: 's3', padTop: 8, align: 'left' } },
    };
    expect(resolveSection(s, 'desktop').scheme).toBe('s1');
    expect(resolveSection(s, 'desktop').settings.align).toBe('center');

    const mobile = resolveSection(s, 'mobile');
    expect(mobile.scheme).toBe('s3');
    expect(mobile.padTop).toBe(8);
    expect(mobile.settings.align).toBe('left');
    // Tablet sets nothing, so it falls back to the desktop base.
    expect(resolveSection(s, 'tablet').scheme).toBe('s1');
    // The base object is never mutated.
    expect(s.scheme).toBe('s1');
    expect(s.settings.align).toBe('center');
  });

  test('visibility rules report why a section is hidden', () => {
    const now = new Date('2026-07-28T00:00:00Z');
    const base = sectionDefaults('hero');

    const expired = {
      ...base,
      visibility: { devices: ['mobile', 'tablet', 'desktop'], start: '', end: '2026-01-01T00:00:00Z' },
    };
    expect(sectionVisibility(expired, { now })).toEqual({ visible: false, reason: 'schedule' });

    const mobileOnly = { ...base, visibility: { devices: ['mobile'], start: '', end: '' } };
    expect(sectionVisibility(mobileOnly, { breakpoint: 'desktop', now }).reason).toBe('device');
    expect(isSectionVisible(mobileOnly, { breakpoint: 'mobile', now })).toBe(true);

    const members = {
      ...base,
      visibility: { devices: ['mobile', 'tablet', 'desktop'], start: '', end: '', audience: 'customer' },
    };
    expect(sectionVisibility(members, { now }).reason).toBe('audience');
    expect(isSectionVisible(members, { now, customer: { id: 'c1' } })).toBe(true);

    // A typo in a date must not blank part of a live storefront.
    const typo = {
      ...base,
      visibility: { devices: ['mobile', 'tablet', 'desktop'], start: 'next tuesday', end: '' },
    };
    expect(isSectionVisible(typo, { now })).toBe(true);
  });

  test('device rules are deferred to CSS unless a breakpoint is passed', () => {
    // The renderer calls this WITHOUT a breakpoint: .sf-doc is a CSS
    // container, so container queries resolve width correctly inside the
    // editor's device frames, where matchMedia would report the browser
    // window. Device rules therefore travel as classes, not JS.
    const mobileOnly = { ...sectionDefaults('hero'), visibility: { devices: ['mobile'] } };
    expect(isSectionVisible(mobileOnly, {})).toBe(true);
    expect(deviceVisibilityClass(mobileOnly)).toBe('sf-hide-tablet sf-hide-desktop');

    // ...but schedule and audience have nothing to do with width, so those
    // are still decided here.
    const expired = { ...sectionDefaults('hero'), visibility: { end: '2020-01-01T00:00:00Z' } };
    expect(isSectionVisible(expired, {})).toBe(false);

    // Showing everywhere emits no class at all.
    expect(deviceVisibilityClass(sectionDefaults('hero'))).toBe('');

    // A per-breakpoint `hidden` override means the same thing at render
    // time as a device rule, so it lands on the same mechanism.
    const hiddenOnMobile = { ...sectionDefaults('hero'), responsive: { mobile: { hidden: true } } };
    expect(deviceVisibilityClass(hiddenOnMobile)).toBe('sf-hide-mobile');
  });

  test('alignment overrides emit a scoped class per breakpoint', () => {
    const s = {
      ...sectionDefaults('product_grid'),
      responsive: { mobile: { align: 'center' }, tablet: { align: 'left' } },
    };
    expect(alignOverrideClass(s)).toBe('sf-align-t-left sf-align-m-center');
    expect(alignOverrideClass(sectionDefaults('product_grid'))).toBe('');
  });

  test('rich text accepts formatted copy and rejects anything executable', () => {
    const ok = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Hi', marks: [{ type: 'bold' }] },
            { type: 'text', text: ' there', marks: [{ type: 'link', attrs: { href: 'https://x.test' } }] },
          ],
        },
      ],
    };
    expect(RichTextDocSchema.safeParse(ok).success).toBe(true);

    const jsHref = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'x', marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }] },
          ],
        },
      ],
    };
    expect(RichTextDocSchema.safeParse(jsHref).success).toBe(false);

    const dataHref = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'x',
              marks: [{ type: 'link', attrs: { href: 'data:text/html;base64,PHNjcmlwdD4=' } }],
            },
          ],
        },
      ],
    };
    expect(RichTextDocSchema.safeParse(dataHref).success).toBe(false);

    // An unknown node type is not in the vocabulary, so it cannot be stored.
    expect(
      RichTextDocSchema.safeParse({ type: 'doc', content: [{ type: 'script', content: [] }] }).success,
    ).toBe(false);

    // Nor can arbitrary attributes ride in on a known node.
    expect(
      RichTextDocSchema.safeParse({
        type: 'doc',
        content: [{ type: 'paragraph', attrs: { onclick: 'steal()' }, content: [] }],
      }).success,
    ).toBe(false);
  });

  test('a text block carries a rich-text doc alongside its plain mirror', () => {
    const section = sectionDefaults('rich_text');
    section.blocks = [
      { id: 'b1', type: 'text', text: 'Hi there', doc: plainToRichDoc('Hi there') },
    ];
    const res = SectionDocumentSchema.safeParse([section]);
    expect(res.success).toBe(true);
    expect(richTextToPlain(res.data[0].blocks[0].doc)).toBe('Hi there');
  });

  test('plain text survives a round trip through the rich-text format', () => {
    const src = 'First line\nsame paragraph\n\nSecond paragraph';
    expect(richTextToPlain(plainToRichDoc(src))).toBe(src);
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

  test('a columns section round-trips with real ids on its nested children', async () => {
    const { agent, ws, slug } = await setupStore();

    const created = await agent
      .post('/v1/storefront/pages')
      .set('X-Workspace-Id', ws.id)
      .send({ page_type: 'home', title: 'Home', blocks: [sectionDefaults('columns')] })
      .expect(201);

    const section = created.body.data.blocks[0];
    expect(section.type).toBe('columns');
    expect(section.id).not.toMatch(/^tmp-/);
    expect(section.settings.cols).toHaveLength(3);
    // The nested blocks are two levels down; without the columns-aware id
    // pass they would keep their tmp- ids and the editor's selection would
    // jump on every save.
    const nestedIds = section.settings.cols.flatMap((c) => c.blocks.map((b) => b.id));
    expect(nestedIds.length).toBeGreaterThan(0);
    expect(nestedIds.every((id) => id && !String(id).startsWith('tmp-'))).toBe(true);

    // Ids are stable across a subsequent save — they are not re-minted.
    const patched = await agent
      .patch(`/v1/storefront/pages/${created.body.data.id}`)
      .set('X-Workspace-Id', ws.id)
      .send({ blocks: created.body.data.blocks })
      .expect(200);
    const again = patched.body.data.blocks[0].settings.cols.flatMap((c) => c.blocks.map((b) => b.id));
    expect(again).toEqual(nestedIds);

    const pub = await request(app).get('/v1/public/pages/home').set('X-Storefront-Slug', slug).expect(200);
    expect(pub.body.data.blocks[0].settings.cols).toHaveLength(3);
  });

  test('per-page SEO overrides persist and reach the public page payload', async () => {
    const { agent, ws, slug } = await setupStore();

    const created = await agent
      .post('/v1/storefront/pages')
      .set('X-Workspace-Id', ws.id)
      .send({
        page_type: 'custom',
        title: 'About',
        slug: 'about',
        blocks: [],
        seo_title: 'About our roastery',
        seo_description: 'Small-batch coffee roasted in Melbourne.',
        og_image_url: 'https://cdn.test/og.png',
      })
      .expect(201);
    const pageId = created.body.data.id;

    let pub = await request(app)
      .get('/v1/public/pages/custom?slug=about')
      .set('X-Storefront-Slug', slug)
      .expect(200);
    expect(pub.body.data.seo_title).toBe('About our roastery');
    expect(pub.body.data.seo_description).toBe('Small-batch coffee roasted in Melbourne.');
    expect(pub.body.data.og_image_url).toBe('https://cdn.test/og.png');

    // Clearing an override sends '' — it must come back as null ("no
    // override"), not as an empty string the storefront has to special-case.
    await agent
      .patch(`/v1/storefront/pages/${pageId}`)
      .set('X-Workspace-Id', ws.id)
      .send({ seo_title: '' })
      .expect(200);

    pub = await request(app)
      .get('/v1/public/pages/custom?slug=about')
      .set('X-Storefront-Slug', slug)
      .expect(200);
    expect(pub.body.data.seo_title).toBeNull();
    // Untouched overrides survive.
    expect(pub.body.data.seo_description).toBe('Small-batch coffee roasted in Melbourne.');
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

import { sectionDefaults } from '@elvera/shared';

/**
 * Starter section layouts per page type — the merchant never begins from
 * a blank canvas. Built from the shared section factories so every node
 * validates against the document schema; the server mints real ids on save.
 */

function withSettings(section, settings) {
  return { ...section, settings: { ...section.settings, ...settings } };
}

export function defaultBlocksFor(pageType) {
  switch (pageType) {
    case 'home':
      return [
        sectionDefaults('hero'),
        sectionDefaults('multicolumn'),
        withSettings(sectionDefaults('product_grid'), { heading: 'Bestsellers', count: 8, columns: 4 }),
        sectionDefaults('collection_list'),
        sectionDefaults('testimonials'),
        sectionDefaults('newsletter'),
      ];
    case 'product':
      // Rendered UNDER the built-in product detail on the live site.
      return [withSettings(sectionDefaults('multicolumn'), { heading: '' }), sectionDefaults('faq')];
    case 'category':
      // Rendered ABOVE the built-in category grid.
      return [withSettings(sectionDefaults('image_banner'), { minH: 240 })];
    case 'cart':
      return [
        withSettings(sectionDefaults('product_grid'), { heading: 'You may also like', count: 4, columns: 4 }),
      ];
    case 'checkout':
      return [withSettings(sectionDefaults('multicolumn'), { heading: '' })];
    case 'custom':
    default:
      return [sectionDefaults('rich_text')];
  }
}

/**
 * Starter layouts a merchant can apply to a new or existing page
 * (EPIC 13.12). Each is a thunk so every application gets fresh section
 * objects with their own temp ids — returning a shared array would let two
 * pages end up holding the same nodes.
 *
 * `pageTypes` limits where a template is offered: a lookbook makes no
 * sense on the checkout page. Templates build on the shared factories, so
 * everything here validates against the document schema by construction —
 * page-templates.test.js proves it rather than trusting it.
 */
function heading(section, text, extra = {}) {
  return {
    ...section,
    blocks: (section.blocks || []).map((b) => (b.type === 'heading' ? { ...b, text } : b)),
    settings: { ...section.settings, ...extra },
  };
}

export const PAGE_TEMPLATES = [
  {
    id: 'home-classic',
    name: 'Classic storefront',
    desc: 'Hero, value props, bestsellers, categories, social proof and a signup.',
    pageTypes: ['home'],
    build: () => defaultBlocksFor('home'),
  },
  {
    id: 'home-editorial',
    name: 'Editorial',
    desc: 'A slideshow-led, story-first home page for brands that lead with imagery.',
    pageTypes: ['home'],
    build: () => [
      sectionDefaults('slideshow'),
      heading(sectionDefaults('rich_text'), 'Our story'),
      withSettings(sectionDefaults('image_text'), { imageSide: 'right' }),
      withSettings(sectionDefaults('product_grid'), { heading: 'Shop the edit', count: 6, columns: 3 }),
      sectionDefaults('testimonials'),
      sectionDefaults('newsletter'),
    ],
  },
  {
    id: 'about',
    name: 'About us',
    desc: 'Banner, story, three-up values and a team-friendly gallery.',
    pageTypes: ['custom'],
    build: () => [
      withSettings(sectionDefaults('image_banner'), { minH: 300 }),
      heading(sectionDefaults('rich_text'), 'Our story'),
      withSettings(sectionDefaults('columns'), { eyebrow: 'What we stand for', heading: 'Our values' }),
      withSettings(sectionDefaults('gallery'), { heading: 'Behind the scenes', columns: 3 }),
      sectionDefaults('newsletter'),
    ],
  },
  {
    id: 'lookbook',
    name: 'Lookbook',
    desc: 'Full-bleed imagery with shoppable hotspots and a product edit.',
    pageTypes: ['custom'],
    build: () => [
      withSettings(sectionDefaults('image_banner'), { minH: 420 }),
      sectionDefaults('gallery'),
      sectionDefaults('hotspot_image'),
      withSettings(sectionDefaults('product_grid'), { heading: 'Shop the look', count: 8, columns: 4 }),
    ],
  },
  {
    id: 'contact',
    name: 'Contact',
    desc: 'A short intro, contact form and the questions you get most.',
    pageTypes: ['custom'],
    build: () => [
      heading(sectionDefaults('rich_text'), 'Get in touch'),
      sectionDefaults('contact_form'),
      sectionDefaults('faq'),
    ],
  },
];

/** Templates offered for a page type. */
export function templatesFor(pageType) {
  return PAGE_TEMPLATES.filter((t) => t.pageTypes.includes(pageType));
}

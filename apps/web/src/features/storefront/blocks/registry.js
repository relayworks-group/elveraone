// Block registry — single source of truth for the editor and renderer.
// Block `type` values match the API's discriminated-union schema in
// packages/shared/src/schemas/store-page.js. The renderer reads `data` and
// `style`; `style` is editor-only sugar persisted as a plain object on top
// of the API's `data` (the server tolerates unknown keys on per-type data
// where strict() isn't enforced — see TODO note below).

export const DEFAULT_STYLE = {
  bg_color: '',
  text_color: '',
  font_family: '',
  font_size: '', // tailwind size key like 'text-sm' OR raw px
  align: 'left',
  height: '', // optional px/rem; defaults per type
  padding_y: '', // override vertical padding
};

export const BLOCK_REGISTRY = [
  {
    type: 'hero',
    label: 'Hero',
    icon: 'sparkle',
    desc: 'Full-bleed headline with image, subhead, and CTA.',
    defaults: {
      heading: 'A bold headline',
      subheading: 'Explain the offer in one sentence.',
      image: '',
      cta_label: 'Shop now',
      cta_url: '/products',
      alignment: 'center',
    },
  },
  {
    type: 'products',
    label: 'Product grid',
    icon: 'boxes',
    desc: '3–6 product tiles drawn from your catalogue.',
    defaults: {
      heading: 'Featured products',
      product_ids: [],
      columns: 3,
      limit: 6,
      sort_by: 'newest',
    },
  },
  {
    type: 'categories',
    label: 'Categories',
    icon: 'list',
    desc: 'Linked category cards.',
    defaults: {
      heading: 'Shop by category',
      category_ids: [],
      columns: 3,
    },
  },
  {
    type: 'text',
    label: 'Text',
    icon: 'file',
    desc: 'Heading + paragraph.',
    defaults: {
      heading: 'About us',
      body: 'Write your story here.',
      alignment: 'left',
    },
  },
  {
    type: 'image_text',
    label: 'Image + text',
    icon: 'imageIcon',
    desc: 'Image alongside a paragraph.',
    defaults: {
      heading: 'Side by side',
      body: 'A paragraph next to an image.',
      image: '',
      image_position: 'left',
    },
  },
  {
    type: 'features',
    label: 'Features',
    icon: 'check',
    desc: 'Row of icon + title + body items.',
    defaults: {
      heading: 'Why us',
      items: [
        { icon: 'truck', title: 'Free shipping over $50', body: 'Australia-wide.' },
        { icon: 'refresh', title: 'Easy returns', body: '30 days, no questions.' },
        { icon: 'shield', title: 'Secure checkout', body: 'Stripe-powered.' },
      ],
    },
  },
  {
    type: 'featured_product',
    label: 'Featured product',
    icon: 'star',
    desc: 'A single product, split layout.',
    defaults: {
      product_id: '',
      layout: 'split',
    },
  },
  {
    type: 'faq',
    label: 'FAQ',
    icon: 'helpCircle',
    desc: 'Question + answer list.',
    defaults: {
      heading: 'Frequently asked',
      items: [
        { question: 'How fast is shipping?', answer: '1–3 business days within Australia.' },
        { question: 'Can I return an item?', answer: 'Yes — 30 days, no questions.' },
      ],
    },
  },
  {
    type: 'hotspot_image',
    label: 'Hotspot image',
    icon: 'target',
    desc: 'An image with shoppable hotspots.',
    defaults: {
      image: '',
      hotspots: [],
    },
  },
];

export function getRegistry(type) {
  return BLOCK_REGISTRY.find((b) => b.type === type) || null;
}

export function defaultDataFor(type) {
  const r = getRegistry(type);
  return r ? structuredClone(r.defaults) : {};
}

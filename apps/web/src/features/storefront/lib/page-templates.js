// Default block layouts that ship with each page type. The merchant never
// starts from a blank screen — they get a sensible starter they can
// modify or replace.
//
// Built from the existing block catalogue (hero, products, categories,
// text, image_text, features, featured_product, faq, hotspot_image).
// Commerce-specific blocks (product_detail / category_header / cart_summary
// / checkout_form) from the new design are a follow-up — once they exist
// in the renderer + schema, swap the relevant entries below.

const TEMPLATES = {
  home: [
    {
      type: 'hero',
      data: {
        heading: 'Welcome to your store',
        subheading: 'Tell visitors what you sell and why they should buy from you.',
        cta_label: 'Shop now',
        cta_url: '/products',
        alignment: 'center',
        vertical_align: 'middle',
      },
    },
    {
      type: 'features',
      data: {
        heading: 'Why us',
        items: [
          { icon: 'truck', title: 'Free shipping over $50', body: 'Australia-wide. 1-2 business days.' },
          { icon: 'refresh', title: 'Easy returns', body: '30 days, no questions asked.' },
          { icon: 'shield', title: 'Secure checkout', body: 'Stripe-powered.' },
        ],
      },
    },
    {
      type: 'products',
      data: {
        heading: 'Bestsellers',
        columns: 4,
        limit: 4,
        sort_by: 'newest',
      },
    },
    {
      type: 'faq',
      data: {
        heading: 'Common questions',
        items: [
          { question: 'How fast is shipping?', answer: '1-3 business days within Australia.' },
          { question: 'Can I return an item?', answer: 'Yes — 30 days, no questions.' },
        ],
      },
    },
  ],

  product: [
    {
      type: 'text',
      data: {
        heading: 'About this product',
        body: 'Details about your product appear on each product page automatically. Add a richer story here that applies to every product.',
        alignment: 'left',
      },
    },
    {
      type: 'products',
      data: { heading: 'You might also like', columns: 4, limit: 4, sort_by: 'newest' },
    },
  ],

  category: [
    {
      type: 'text',
      data: {
        heading: 'Collection',
        body: 'Add a short description that appears at the top of every category page.',
        alignment: 'center',
      },
    },
    {
      type: 'products',
      data: { heading: '', columns: 4, limit: 12, sort_by: 'newest' },
    },
  ],

  cart: [
    {
      type: 'text',
      data: {
        heading: 'Your cart',
        body: 'The cart lines and totals render here automatically at checkout time.',
        alignment: 'left',
      },
    },
    {
      type: 'features',
      data: {
        heading: '',
        items: [
          { icon: 'shield', title: 'Secure checkout', body: 'Encrypted, PCI-compliant.' },
          { icon: 'truck', title: 'Fast dispatch', body: 'Ships in 48 hours.' },
          { icon: 'refresh', title: 'Easy returns', body: '30-day guarantee.' },
        ],
      },
    },
    {
      type: 'products',
      data: { heading: 'Add a little extra', columns: 4, limit: 4, sort_by: 'newest' },
    },
  ],

  checkout: [
    {
      type: 'text',
      data: {
        heading: 'Checkout',
        body: 'The Stripe-powered checkout form renders here. Use this area for trust signals, return-policy reminders, or contact details.',
        alignment: 'left',
      },
    },
    {
      type: 'features',
      data: {
        heading: '',
        items: [
          { icon: 'shield', title: 'Secure', body: 'PCI-compliant via Stripe.' },
          { icon: 'truck', title: 'Tracked', body: 'You’ll get a tracking link by email.' },
          { icon: 'refresh', title: '30-day returns', body: 'No questions asked.' },
        ],
      },
    },
  ],

  custom: [
    {
      type: 'hero',
      data: {
        heading: 'New page',
        subheading: 'Replace this placeholder with your own content.',
        alignment: 'center',
        vertical_align: 'middle',
      },
    },
    {
      type: 'text',
      data: { heading: 'About', body: 'Tell your story here.', alignment: 'left' },
    },
  ],
};

/**
 * Default starter blocks for a new page of the given type. Returns a fresh
 * array each call (callers mutate it freely). Unknown types get an empty
 * array — the editor still lets the merchant build from scratch.
 */
export function defaultBlocksFor(pageType) {
  const tpl = TEMPLATES[pageType];
  if (!tpl) return [];
  // Deep clone so callers can mutate without leaking back into the const.
  return tpl.map((b) => ({ type: b.type, data: structuredClone(b.data) }));
}

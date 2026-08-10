/**
 * Editor-facing section registry: label, description, icon key (from
 * @/components/ui/icon) and picker group per section type. Render logic
 * lives in sections.jsx; validation in @elvera/shared store-document.
 */
export const SECTION_REGISTRY = [
  {
    type: 'hero',
    label: 'Hero',
    icon: 'sparkle',
    group: 'Hero & media',
    desc: 'Full-bleed headline with optional image and CTA.',
  },
  {
    type: 'slideshow',
    label: 'Slideshow',
    icon: 'imageIcon',
    group: 'Hero & media',
    desc: 'Rotating full-width slides with their own schemes.',
  },
  {
    type: 'image_banner',
    label: 'Image banner',
    icon: 'imageIcon',
    group: 'Hero & media',
    desc: 'Image with overlaid heading and button.',
  },
  {
    type: 'video',
    label: 'Video',
    icon: 'play',
    group: 'Hero & media',
    desc: 'Embedded YouTube or Vimeo player.',
  },
  { type: 'gallery', label: 'Gallery', icon: 'layoutGrid', group: 'Hero & media', desc: 'Grid of images.' },
  {
    type: 'image_text',
    label: 'Image + text',
    icon: 'layout',
    group: 'Hero & media',
    desc: 'Image beside heading, copy and button.',
  },
  {
    type: 'countdown',
    label: 'Countdown',
    icon: 'calendar',
    group: 'Hero & media',
    desc: 'Deadline timer for drops and sales.',
  },
  {
    type: 'marquee',
    label: 'Marquee',
    icon: 'moveRight',
    group: 'Hero & media',
    desc: 'Scrolling announcement strip.',
  },

  {
    type: 'rich_text',
    label: 'Rich text',
    icon: 'file',
    group: 'Content',
    desc: 'Heading, paragraphs and buttons.',
  },
  {
    type: 'multicolumn',
    label: 'Multicolumn',
    icon: 'list',
    group: 'Content',
    desc: 'Icon + title + text columns (value props).',
  },
  {
    type: 'columns',
    label: 'Columns',
    icon: 'layoutGrid',
    group: 'Content',
    desc: '2–4 columns, each with its own stack of blocks.',
  },
  {
    type: 'faq',
    label: 'FAQ',
    icon: 'helpCircle',
    group: 'Content',
    desc: 'Expandable question + answer list.',
  },

  {
    type: 'product_grid',
    label: 'Product grid',
    icon: 'boxes',
    group: 'Commerce',
    desc: 'Products from your catalogue — all, a category, or hand-picked.',
  },
  {
    type: 'featured_product',
    label: 'Featured product',
    icon: 'star',
    group: 'Commerce',
    desc: 'One product, large.',
  },
  {
    type: 'collection_list',
    label: 'Collection list',
    icon: 'tag',
    group: 'Commerce',
    desc: 'Category cards with images.',
  },
  {
    type: 'hotspot_image',
    label: 'Hotspot image',
    icon: 'target',
    group: 'Commerce',
    desc: 'A shoppable image with product pins.',
  },

  {
    type: 'testimonials',
    label: 'Testimonials',
    icon: 'message',
    group: 'Social proof',
    desc: 'Customer quotes.',
  },
  {
    type: 'logo_list',
    label: 'Logo list',
    icon: 'shield',
    group: 'Social proof',
    desc: '“As seen in” press / partner logos.',
  },

  {
    type: 'newsletter',
    label: 'Newsletter',
    icon: 'mail',
    group: 'Engagement',
    desc: 'Email capture — subscribers land in Customers.',
  },
  {
    type: 'contact_form',
    label: 'Contact form',
    icon: 'send',
    group: 'Engagement',
    desc: 'Message form — submissions land in Customers.',
  },
];

export const SECTION_GROUPS = ['Hero & media', 'Content', 'Commerce', 'Social proof', 'Engagement'];

export function sectionMeta(type) {
  return (
    SECTION_REGISTRY.find((s) => s.type === type) || {
      type,
      label: type,
      icon: 'file',
      group: 'Content',
      desc: '',
    }
  );
}

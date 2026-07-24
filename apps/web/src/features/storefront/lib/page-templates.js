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

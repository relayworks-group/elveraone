import { describe, expect, test } from 'vitest';
import { SectionDocumentSchema } from '@elvera/shared';
import { PAGE_TEMPLATES, defaultBlocksFor, templatesFor } from './page-templates.js';

/**
 * Starter layouts are hand-authored block JSON (EPIC 13.12). Nothing at
 * runtime re-validates them before they reach the canvas, so a typo in a
 * settings key would only surface as a failed save after the merchant had
 * already lost their page. These tests are that guard.
 */
describe('page templates', () => {
  test('every template produces a valid section document', () => {
    for (const t of PAGE_TEMPLATES) {
      const result = SectionDocumentSchema.safeParse(t.build());
      expect(result.success, `${t.id}: ${JSON.stringify(result.error?.flatten())}`).toBe(true);
    }
  });

  test('every page type’s starter blocks validate', () => {
    for (const pageType of ['home', 'product', 'category', 'cart', 'checkout', 'custom']) {
      const result = SectionDocumentSchema.safeParse(defaultBlocksFor(pageType));
      expect(result.success, `${pageType}: ${JSON.stringify(result.error?.flatten())}`).toBe(true);
    }
  });

  test('each application builds fresh nodes', () => {
    // Templates are thunks precisely so two pages can't end up holding the
    // same section objects — applying one twice must not alias.
    const [first, second] = [PAGE_TEMPLATES[0].build(), PAGE_TEMPLATES[0].build()];
    expect(first[0]).not.toBe(second[0]);
    expect(first[0].id).not.toBe(second[0].id);
  });

  test('templates are offered only for page types they suit', () => {
    expect(templatesFor('home').map((t) => t.id)).toEqual(['home-classic', 'home-editorial']);
    expect(templatesFor('custom').map((t) => t.id)).toEqual(['about', 'lookbook', 'contact']);
    // A lookbook on the checkout page would be nonsense.
    expect(templatesFor('checkout')).toHaveLength(0);
  });

  test('every template declares at least one page type and some content', () => {
    for (const t of PAGE_TEMPLATES) {
      expect(t.pageTypes.length, t.id).toBeGreaterThan(0);
      expect(t.build().length, t.id).toBeGreaterThan(0);
      expect(t.name, t.id).toBeTruthy();
      expect(t.desc, t.id).toBeTruthy();
    }
  });
});

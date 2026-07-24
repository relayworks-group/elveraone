import { StoreDocument } from '@/features/storefront/document/StoreDocument';
import {
  usePublicPage,
  usePublicProducts,
  usePublicCategories,
  subscribeNewsletter,
  submitContact,
} from '@/lib/queries/public-store';
import { useStore } from './StoreContext';

/**
 * Renders the merchant-authored sections of a system page (product,
 * category, cart, checkout) around that page's built-in content. This is
 * what connects the page editor to the live store for non-home pages —
 * a hero above the category grid, an FAQ under the product detail, etc.
 *
 * `pageSlug` lets category pages prefer a per-category override row
 * (page_type='category', slug='<category-slug>') and fall back to the
 * store-wide default (slug=''). Pages that don't exist or have no
 * sections render nothing.
 */
export function PageBlocks({ pageType, pageSlug = '' }) {
  const { slug, settings, storeBase } = useStore();
  const specificQ = usePublicPage(slug, pageType, pageSlug);
  const fallbackQ = usePublicPage(pageSlug ? slug : null, pageType, '');

  const page = specificQ.data || (specificQ.isError || !pageSlug ? fallbackQ.data : null);
  const sections = page?.blocks || [];
  if (sections.length === 0) return null;

  return <SectionsBody sections={sections} settings={settings} storeBase={storeBase} />;
}

// Split so the product/category fetches only happen when there ARE sections.
function SectionsBody({ sections, settings, storeBase }) {
  const { slug, addItem } = useStore();
  const productsQ = usePublicProducts(slug, { limit: 60 });
  const categoriesQ = usePublicCategories(slug);
  return (
    <StoreDocument
      settings={settings}
      sections={sections}
      chrome={false}
      ctx={{
        storeBase,
        products: productsQ.data?.data || [],
        categories: categoriesQ.data || [],
        onNewsletter: (email) => subscribeNewsletter(slug, email),
        onContact: (fields) => submitContact(slug, fields),
        onAddToCart: (product) => addItem(product, 1),
      }}
    />
  );
}

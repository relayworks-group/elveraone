import { useParams, Navigate } from 'react-router-dom';
import { I } from '@/components/ui/icon';
import { StoreDocument } from '@/features/storefront/document/StoreDocument';
import {
  usePublicPage,
  usePublicProducts,
  usePublicCategories,
  subscribeNewsletter,
  submitContact,
} from '@/lib/queries/public-store';
import { useStore } from './StoreContext';
import { useDocumentHead } from '@/lib/use-document-head';

// Renders a section-document page (home or custom) through the shared
// StoreDocument renderer — announcement bar, header, sections, footer.
function RenderedPage({ pageType, pageSlug = '' }) {
  const { slug, settings, storeBase, cart, openDrawer, openSearch, addItem, customer } = useStore();
  const pageQ = usePublicPage(slug, pageType, pageSlug);
  // Sections may reference products/categories (grids, featured, etc.).
  const productsQ = usePublicProducts(slug, { limit: 60 });
  const categoriesQ = usePublicCategories(slug);

  // Per-page SEO overrides, falling back to the store-wide values we
  // already hold — one fallback chain, resolved in one place (EPIC 13.10).
  const page = pageQ.data;
  useDocumentHead({
    title: page?.seo_title || settings?.seo_title || page?.title || settings?.store_name || '',
    description: page?.seo_description || settings?.seo_description || settings?.store_tagline || '',
    image: page?.og_image_url || settings?.og_image_url || '',
    canonical: typeof window !== 'undefined' ? window.location.href.split('?')[0] : '',
    siteName: settings?.store_name || '',
  });

  if (pageQ.isLoading) {
    return <PageLoading />;
  }

  if (pageQ.isError || !pageQ.data) {
    return <PageMissing storeBase={storeBase} />;
  }

  return (
    <StoreDocument
      settings={settings}
      sections={pageQ.data.blocks || []}
      chrome
      ctx={{
        storeBase,
        products: productsQ.data?.data || [],
        categories: categoriesQ.data || [],
        onSearch: openSearch,
        onCart: openDrawer,
        cartCount: cart.count,
        onNewsletter: (email) => subscribeNewsletter(slug, email),
        onContact: (fields) => submitContact(slug, fields),
        onAddToCart: (product) => addItem(product, 1),
        customer,
      }}
    />
  );
}

export function StorefrontHome() {
  return <RenderedPage pageType="home" />;
}

export function CustomPage() {
  const { pageSlug } = useParams();
  return <RenderedPage pageType="custom" pageSlug={pageSlug} />;
}

/**
 * The bare /product route is the product *template* page — it has no
 * standalone URL, so send the visitor to the first real product (where the
 * template's blocks actually render). Falls back to the store home only when
 * the catalogue is genuinely empty.
 */
export function ProductIndexRedirect() {
  const { slug, storeBase } = useStore();
  const productsQ = usePublicProducts(slug, { limit: 1 });
  if (productsQ.isLoading) return <PageLoading />;
  const first = productsQ.data?.data?.[0];
  return <Navigate to={first ? `${storeBase}/product/${first.slug || first.id}` : storeBase} replace />;
}

function PageLoading() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center text-slate-300">
      <I.loader size={24} className="animate-spin" />
    </div>
  );
}

function PageMissing({ storeBase }) {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-6">
      <I.file size={28} className="text-slate-300 mb-3" />
      <h1 className="text-xl font-bold text-slate-900">Page not found</h1>
      <p className="text-sm text-slate-500 mt-1 mb-4">This page doesn’t exist or isn’t published yet.</p>
      <a href={storeBase} className="text-sm font-semibold text-slate-900 underline">
        Back to home
      </a>
    </div>
  );
}

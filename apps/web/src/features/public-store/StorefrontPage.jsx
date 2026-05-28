import { useParams } from 'react-router-dom';
import { I } from '@/components/ui/icon';
import { BlockRenderer } from '@/features/storefront/blocks/BlockRenderer';
import { usePublicPage, usePublicProducts, usePublicCategories } from '@/lib/queries/public-store';
import { useStore } from './StoreContext';

// Renders a block-driven page (home or custom) through the shared
// BlockRenderer, with nav + footer chrome and store-relative links.
function RenderedPage({ pageType, pageSlug = '' }) {
  const { slug, settings, storeBase } = useStore();
  const pageQ = usePublicPage(slug, pageType, pageSlug);
  // Blocks may reference products/categories (grids, featured, etc.).
  const productsQ = usePublicProducts(slug, { limit: 60 });
  const categoriesQ = usePublicCategories(slug);

  if (pageQ.isLoading) {
    return <PageLoading />;
  }

  if (pageQ.isError || !pageQ.data) {
    return <PageMissing storeBase={storeBase} />;
  }

  return (
    <BlockRenderer
      blocks={pageQ.data.blocks || []}
      navigation
      footer
      settings={settings}
      products={productsQ.data?.data || []}
      categories={categoriesQ.data || []}
      storeBase={storeBase}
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

import { useEffect } from 'react';
import { Outlet, useParams } from 'react-router-dom';
import { I } from '@/components/ui/icon';
import { usePublicStore } from '@/lib/queries/public-store';
import { fontStackFor, ensureGoogleFont } from '@/lib/fonts';
import { StoreProvider } from './StoreContext';
import { CartDrawer } from './CartDrawer';
import { SearchOverlay } from './SearchOverlay';

// Resolves the store from the :slug route param, applies the store's theme
// (font + body colour) site-wide, and renders the matched page via <Outlet>.
// No auth, no app chrome — this is the public storefront shell.
export function PublicStoreLayout() {
  const { slug } = useParams();
  const storeQ = usePublicStore(slug);

  // Load the merchant's chosen web font once the settings arrive.
  const globalFont = storeQ.data?.settings?.global_font;
  useEffect(() => {
    ensureGoogleFont(globalFont);
  }, [globalFont]);

  if (storeQ.isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-400">
        <I.loader size={24} className="animate-spin" />
      </div>
    );
  }

  if (storeQ.isError || !storeQ.data?.workspace) {
    return <StoreNotFound slug={slug} />;
  }

  const { workspace, settings: rawSettings } = storeQ.data;
  // The storefront-specific logo wins; the workspace logo (set during
  // onboarding / workspace settings) is the natural fallback so stores
  // aren't logo-less just because Storefront → Settings was never touched.
  const settings = {
    ...rawSettings,
    store_logo: rawSettings?.store_logo || workspace?.logo_url || null,
    store_name: rawSettings?.store_name || workspace?.name || '',
  };
  const fontFamily = fontStackFor(settings?.global_font);

  return (
    <StoreProvider slug={slug} store={workspace} settings={settings}>
      <div
        className="min-h-screen bg-white"
        style={{ fontFamily, color: settings?.global_body_color || undefined }}
      >
        <Outlet />
        {/* Site-wide overlays — available on block-rendered and system pages alike */}
        <CartDrawer />
        <SearchOverlay />
      </div>
    </StoreProvider>
  );
}

function StoreNotFound({ slug }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center text-center px-6">
      <I.store size={32} className="text-slate-300 mb-3" />
      <h1 className="text-xl font-bold text-slate-900">Store not found</h1>
      <p className="text-sm text-slate-500 mt-1">
        No storefront is published at <span className="font-mono">{slug}</span>.
      </p>
    </div>
  );
}

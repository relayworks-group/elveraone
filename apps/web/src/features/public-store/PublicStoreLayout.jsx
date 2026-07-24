import { Outlet, useParams } from 'react-router-dom';
import { I } from '@/components/ui/icon';
import { usePublicStore } from '@/lib/queries/public-store';
import { StoreProvider } from './StoreContext';

// Resolves the store from the :slug route param, applies the store's theme
// (font + body colour) site-wide, and renders the matched page via <Outlet>.
// No auth, no app chrome — this is the public storefront shell.
export function PublicStoreLayout() {
  const { slug } = useParams();
  const storeQ = usePublicStore(slug);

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

  const { workspace, settings } = storeQ.data;
  const fontFamily = fontStackFor(settings?.global_font);

  return (
    <StoreProvider slug={slug} store={workspace} settings={settings}>
      {/* The app shell locks `body { overflow: hidden }` and scrolls inside its
          own container. The public storefront has no such container, so it must
          establish its own full-height scroll context or the page can't scroll. */}
      <div
        className="h-screen overflow-y-auto bg-white"
        style={{ fontFamily, color: settings?.global_body_color || undefined }}
      >
        <Outlet />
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

export function fontStackFor(name) {
  if (!name) return undefined;
  if (/Playfair|Georgia|serif/i.test(name)) return `'${name}', Georgia, serif`;
  if (/Mono/i.test(name)) return `'${name}', ui-monospace, monospace`;
  return `'${name}', system-ui, sans-serif`;
}

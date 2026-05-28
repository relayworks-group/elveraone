import { I } from '@/components/ui/icon';
import { useStore } from './StoreContext';

// Nav + footer chrome for non-block public pages (product, category, cart,
// checkout). Block-rendered pages get their chrome from BlockRenderer; this
// keeps the surrounding pages visually consistent with it.
export function StoreChrome({ children }) {
  const { settings, storeBase, cart } = useStore();
  const links = Array.isArray(settings?.navigation_links) ? settings.navigation_links : [];

  return (
    <div className="bg-white text-slate-900 min-h-screen flex flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center gap-6">
          <a
            href={storeBase}
            className="flex items-center gap-2 font-bold tracking-tight"
            style={{ color: settings?.global_heading_color }}
          >
            {settings?.store_logo ? (
              <img
                src={settings.store_logo}
                alt={settings?.store_name || 'logo'}
                style={{ height: settings?.store_logo_size || '32px' }}
              />
            ) : (
              <span className="text-lg">{settings?.store_name || 'Your Store'}</span>
            )}
          </a>
          <nav className="ml-auto hidden md:flex items-center gap-6 text-sm text-slate-700">
            {links.map((l, i) => (
              <a key={i} href={l.url} className="hover:text-slate-900">
                {l.label}
              </a>
            ))}
          </nav>
          <a
            href={`${storeBase}/cart`}
            className="relative w-9 h-9 rounded-md hover:bg-slate-100 inline-flex items-center justify-center text-slate-700"
            aria-label="Cart"
          >
            <I.cart size={15} />
            {cart.count > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-slate-900 text-white text-[10px] font-mono flex items-center justify-center">
                {cart.count}
              </span>
            )}
          </a>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-slate-200 bg-slate-50">
        <div className="max-w-6xl mx-auto px-6 py-8 text-xs text-slate-500">
          {settings?.footer_text ||
            `© ${new Date().getFullYear()} ${settings?.store_name || 'Your Store'}. All rights reserved.`}
        </div>
      </footer>
    </div>
  );
}

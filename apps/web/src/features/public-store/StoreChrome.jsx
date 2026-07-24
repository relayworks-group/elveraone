import { useEffect } from 'react';
import { ThemeProvider, resolveTheme, schemeOf, stack } from '@/features/storefront/document/theme';
import { AnnouncementBar, StoreHeader, StoreFooter } from '@/features/storefront/document/chrome';
import { ensureGoogleFont } from '@/lib/fonts';
import { useStore } from './StoreContext';
import '@/features/storefront/document/storefront.css';

// Chrome for the system pages (product, category, cart, checkout): the
// SAME themed announcement bar + header + footer the document renderer
// uses, so every page of the store looks like one site.
//
// The scoped <style> block below themes the system pages' CONTENT too —
// page surface, heading typeface/colour and primary buttons follow the
// store theme, so a Terra or Lumen store doesn't fall back to grey
// defaults the moment a visitor opens a product.
export function StoreChrome({ children }) {
  const { settings, storeBase, cart, openDrawer, openSearch, customer } = useStore();
  const theme = resolveTheme(settings);
  const s1 = schemeOf(theme, 's1');

  useEffect(() => {
    ensureGoogleFont(theme.headingFont);
    ensureGoogleFont(theme.bodyFont);
  }, [theme.headingFont, theme.bodyFont]);

  const ctx = {
    storeBase,
    onSearch: openSearch,
    onCart: openDrawer,
    cartCount: cart.count,
    customer,
  };

  return (
    <ThemeProvider value={theme}>
      <style>{`
        .sf-system { background: ${s1.bg}; color: ${s1.text}; font-family: ${stack(theme.bodyFont)}; }
        .sf-system h1, .sf-system h2, .sf-system h3 { font-family: ${stack(theme.headingFont)}; color: ${s1.text}; }
        .sf-btn-primary {
          background: ${s1.btnBg};
          color: ${s1.btnText};
          border-radius: ${theme.button.radius}px;
          transition: opacity .15s;
        }
        .sf-btn-primary:hover { opacity: .9; }
      `}</style>
      <div className="sf-doc min-h-screen flex flex-col" style={{ background: s1.bg }}>
        <AnnouncementBar announcement={settings?.announcement} ctx={ctx} />
        <StoreHeader settings={settings} header={settings?.storefront_header} ctx={ctx} />
        <main className="flex-1 sf-system">{children}</main>
        <StoreFooter settings={settings} footer={settings?.storefront_footer} ctx={ctx} />
      </div>
    </ThemeProvider>
  );
}

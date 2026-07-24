import { useEffect, useState } from 'react';
import { I } from '@/components/ui/icon';
import { cn } from '@/lib/cn';
import { useTheme, schemeOf, stack, buttonStyle } from './theme';
import { PaymentBadges } from './PaymentBadges';

/**
 * Document chrome — announcement bar, header, footer. Shared verbatim by
 * the editor canvas (inert links, click-to-select) and the public store
 * (live links, cart/search hooks), so what merchants see is what ships.
 *
 * `ctx`: { editable, onSelect(kind), selectedKind, storeBase, onSearch,
 *          onCart, cartCount }
 */

function chromeShell(ctx, kind, children, className, style) {
  const selected = ctx?.selectedKind === kind;
  return (
    <div
      onClick={
        ctx?.editable
          ? (e) => {
              e.preventDefault();
              e.stopPropagation();
              ctx.onSelect?.(kind);
            }
          : undefined
      }
      className={cn(
        className,
        ctx?.editable && 'cursor-pointer outline-2 outline-offset-[-2px] transition-[outline-color]',
        ctx?.editable && (selected ? 'outline-slate-900' : 'outline-transparent hover:outline-slate-300'),
      )}
      style={style}
    >
      {children}
    </div>
  );
}

export function AnnouncementBar({ announcement, ctx }) {
  const theme = useTheme();
  const messages = announcement?.messages?.filter(Boolean) || [];
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    if (messages.length < 2) return undefined;
    const t = setInterval(() => setIdx((i) => (i + 1) % messages.length), 4200);
    return () => clearInterval(t);
  }, [messages.length]);

  if (!announcement?.enabled || messages.length === 0) return null;
  const scheme = schemeOf(theme, announcement.scheme || 's3');
  const text = messages[idx % messages.length];

  return chromeShell(
    ctx,
    'announcement',
    <div className="h-9 flex items-center justify-center px-4">
      {announcement.href && !ctx?.editable ? (
        <a
          href={withBase(announcement.href, ctx)}
          className="text-[11px] font-medium tracking-wide hover:underline truncate"
        >
          {text}
        </a>
      ) : (
        <p className="text-[11px] font-medium tracking-wide truncate">{text}</p>
      )}
    </div>,
    '',
    { background: scheme.bg, color: scheme.text, fontFamily: stack(theme.bodyFont) },
  );
}

function withBase(href, ctx) {
  if (!href) return undefined;
  if (/^https?:\/\//.test(href)) return href;
  const base = ctx?.storeBase || '';
  return `${base}${href.startsWith('/') ? href : `/${href}`}`;
}

export function StoreHeader({ settings, header, ctx }) {
  const theme = useTheme();
  const scheme = schemeOf(theme, 's1');
  const [menuOpen, setMenuOpen] = useState(false);
  const menu = header?.menu?.length
    ? header.menu
    : (settings?.navigation_links || []).map((l) => ({ label: l.label, href: l.url }));

  const layout = header?.layout || 'classic';
  const menuAlign = header?.menuAlign || 'right';

  const hamburger = menu.length > 0 && (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        setMenuOpen((o) => !o);
      }}
      aria-label="Menu"
      aria-expanded={menuOpen}
      className="sf-nav-toggle w-9 h-9 rounded-md hover:bg-black/5 items-center justify-center -ml-2"
      style={{ color: scheme.text }}
    >
      {menuOpen ? <I.x size={17} /> : <I.menu size={17} />}
    </button>
  );

  const logoEl = (
    <a
      href={ctx?.editable ? undefined : ctx?.storeBase || '/'}
      className="flex items-center gap-2 font-bold tracking-tight shrink-0"
      style={{ color: scheme.text, fontFamily: stack(theme.headingFont) }}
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
  );

  const navEl = (
    <nav
      className="sf-nav items-center gap-6 text-sm"
      style={{ color: scheme.text, fontFamily: stack(theme.bodyFont) }}
    >
      {menu.map((l, i) => (
        <a
          key={i}
          href={ctx?.editable ? undefined : withBase(l.href, ctx)}
          className="opacity-80 hover:opacity-100 transition-opacity"
        >
          {l.label}
        </a>
      ))}
    </nav>
  );

  const iconsEl = (
    <div className="flex items-center gap-1.5 shrink-0" style={{ color: scheme.text }}>
      {header?.showSearch !== false && (
        <button
          type="button"
          onClick={ctx?.editable ? undefined : ctx?.onSearch}
          aria-label="Search products"
          className="w-9 h-9 rounded-md hover:bg-black/5 inline-flex items-center justify-center"
        >
          <I.search size={15} />
        </button>
      )}
      {header?.showAccount !== false && (
        <a
          href={ctx?.editable ? undefined : `${ctx?.storeBase || ''}/account`}
          aria-label={ctx?.customer ? 'Your account' : 'Sign in'}
          className="h-9 px-2 rounded-md hover:bg-black/5 inline-flex items-center justify-center gap-1.5"
          style={{ fontFamily: stack(theme.bodyFont) }}
        >
          <I.user size={15} />
          <span className="sf-nav text-sm">
            {ctx?.customer ? ctx.customer.name?.split(' ')[0] || 'Account' : 'Sign in'}
          </span>
        </a>
      )}
      {header?.showCart !== false && (
        <button
          type="button"
          onClick={ctx?.editable ? undefined : ctx?.onCart}
          aria-label="Cart"
          className="relative w-9 h-9 rounded-md hover:bg-black/5 inline-flex items-center justify-center"
        >
          <I.cart size={15} />
          {(ctx?.cartCount || 0) > 0 && (
            <span
              className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full text-[10px] font-mono flex items-center justify-center"
              style={{ background: scheme.btnBg, color: scheme.btnText }}
            >
              {ctx.cartCount}
            </span>
          )}
        </button>
      )}
    </div>
  );

  // ── Structural header treatments ──
  // center  → centred logo, menu on a second row
  // split   → menu pinned left of the logo, icons right
  // minimal → logo + icons only; menu always behind the toggle
  // classic → logo left, menu positioned by menuAlign, icons right
  let inner;
  if (layout === 'center') {
    inner = (
      <div className="mx-auto px-6" style={{ maxWidth: theme.container }}>
        <div className="h-16 flex items-center gap-4">
          {hamburger}
          <div className="flex-1" />
          {logoEl}
          <div className="flex-1" />
          {iconsEl}
        </div>
        <nav
          className="sf-nav items-center justify-center gap-7 text-sm pb-3 -mt-1"
          style={{ color: scheme.text, fontFamily: stack(theme.bodyFont) }}
        >
          {menu.map((l, i) => (
            <a
              key={i}
              href={ctx?.editable ? undefined : withBase(l.href, ctx)}
              className="opacity-80 hover:opacity-100 transition-opacity"
            >
              {l.label}
            </a>
          ))}
        </nav>
      </div>
    );
  } else if (layout === 'split') {
    inner = (
      <div className="mx-auto px-6 h-16 flex items-center gap-4" style={{ maxWidth: theme.container }}>
        {hamburger}
        {navEl}
        <div className="flex-1" />
        {logoEl}
        <div className="flex-1" />
        {iconsEl}
      </div>
    );
  } else if (layout === 'minimal') {
    inner = (
      <div
        className="sf-header-minimal mx-auto px-6 h-16 flex items-center gap-4"
        style={{ maxWidth: theme.container }}
      >
        {hamburger}
        {logoEl}
        <div className="flex-1" />
        {iconsEl}
      </div>
    );
  } else {
    inner = (
      <div className="mx-auto px-6 h-16 flex items-center gap-4" style={{ maxWidth: theme.container }}>
        {hamburger}
        {logoEl}
        {menuAlign !== 'left' && <div className="flex-1" />}
        {navEl}
        {menuAlign !== 'right' && <div className="flex-1" />}
        {iconsEl}
      </div>
    );
  }

  const mobileMenu = menuOpen ? (
    <nav
      className="border-t px-6 py-3 space-y-1"
      style={{ borderColor: 'rgba(0,0,0,0.08)', fontFamily: stack(theme.bodyFont) }}
    >
      {menu.map((l, i) => (
        <a
          key={i}
          href={ctx?.editable ? undefined : withBase(l.href, ctx)}
          onClick={ctx?.editable ? (e) => e.preventDefault() : () => setMenuOpen(false)}
          className="block py-2 text-sm font-medium opacity-85 hover:opacity-100"
          style={{ color: scheme.text }}
        >
          {l.label}
        </a>
      ))}
    </nav>
  ) : null;

  return chromeShell(
    ctx,
    'header',
    <>
      {inner}
      {mobileMenu}
    </>,
    cn('border-b', header?.sticky && !ctx?.editable && 'sticky top-0 z-[90]'),
    { background: scheme.bg, borderColor: 'rgba(0,0,0,0.08)' },
  );
}

function FooterNewsletter({ scheme, accent, theme, ctx }) {
  const [email, setEmail] = useState('');
  const [state, setState] = useState('idle');
  const submit = async (e) => {
    e.preventDefault();
    if (ctx?.editable || !email || state === 'busy' || !ctx?.onNewsletter) return;
    setState('busy');
    try {
      await ctx.onNewsletter(email);
      setState('done');
    } catch {
      setState('error');
    }
  };
  if (state === 'done') {
    return (
      <p className="text-sm font-medium inline-flex items-center gap-1.5 mt-2">
        <I.checkCircle size={14} /> You&rsquo;re on the list — welcome!
      </p>
    );
  }
  return (
    <form onSubmit={submit} className="mt-3 flex gap-2 flex-wrap">
      <input
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Email address"
        aria-label="Email address"
        className="flex-1 min-w-[150px] h-11 px-4 text-sm outline-none"
        style={{
          borderRadius: theme.button.radius,
          background: scheme.bg === '#FFFFFF' ? `${scheme.text}08` : '#FFFFFF',
          color: '#1f2937',
          border: `1px solid ${scheme.text}1f`,
        }}
      />
      <button
        type="submit"
        disabled={state === 'busy'}
        className="h-11 px-5 text-sm font-semibold hover:opacity-90 disabled:opacity-60"
        style={{ borderRadius: theme.button.radius, background: accent.bg, color: accent.text }}
      >
        {state === 'busy' ? '…' : 'Submit'}
      </button>
      {state === 'error' && (
        <p className="w-full text-[11px]" style={{ color: scheme.muted }}>
          Something went wrong — please try again.
        </p>
      )}
    </form>
  );
}

export function StoreFooter({ settings, footer, ctx }) {
  const theme = useTheme();
  const f = footer || {};
  const scheme = schemeOf(theme, f.scheme || 's2');
  const accent = schemeOf(theme, 's4');
  const columns = f.columns?.length
    ? f.columns
    : [
        {
          title: 'Shop',
          links: (settings?.navigation_links || []).slice(0, 5).map((l) => ({ label: l.label, href: l.url })),
        },
      ];

  const copyright =
    settings?.footer_text ||
    `© ${new Date().getFullYear()} ${settings?.store_name || 'Your Store'}. All rights reserved.`;

  const backToTop = f.showBackToTop !== false && (
    <button
      type="button"
      aria-label="Back to top"
      onClick={ctx?.editable ? undefined : () => window.scrollTo({ top: 0, behavior: 'smooth' })}
      className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 hover:opacity-90 shadow-md"
      style={{ background: accent.btnBg, color: accent.btnText }}
    >
      <I.chevUp size={15} />
    </button>
  );

  const bottomBar = (
    <div style={{ background: accent.bg, color: accent.text }}>
      <div
        className="mx-auto px-6 py-3.5 flex items-center justify-between flex-wrap gap-3"
        style={{ maxWidth: theme.container }}
      >
        <p className="text-xs">{copyright}</p>
        {f.showPayments !== false && <PaymentBadges />}
        <div className="flex items-center gap-3">
          <p className="text-[11px] opacity-85">
            Powered by <span className="font-semibold">Elvera</span>
          </p>
          {backToTop}
        </div>
      </div>
    </div>
  );

  if (f.layout === 'minimal') {
    return chromeShell(
      ctx,
      'footer',
      <>
        <div className="mx-auto px-6 py-10 text-center" style={{ maxWidth: theme.container }}>
          <p className="font-bold tracking-tight text-lg" style={{ fontFamily: stack(theme.headingFont) }}>
            {settings?.store_name || 'Your Store'}
          </p>
          {f.tagline ? (
            <p className="text-xs mt-1.5" style={{ color: scheme.muted }}>
              {f.tagline}
            </p>
          ) : null}
          <SocialRow socials={f.socials} scheme={scheme} ctx={ctx} className="justify-center mt-4" />
        </div>
        {bottomBar}
      </>,
      '',
      { background: scheme.bg, color: scheme.text, fontFamily: stack(theme.bodyFont) },
    );
  }

  if (f.layout === 'brand') {
    const flatLinks = columns.flatMap((c) => c.links || []).slice(0, 6);
    return chromeShell(
      ctx,
      'footer',
      <>
        <div className="mx-auto px-6 py-14 text-center" style={{ maxWidth: 760 }}>
          {settings?.store_logo ? (
            <img
              src={settings.store_logo}
              alt={settings?.store_name || 'logo'}
              className="mx-auto"
              style={{ height: settings?.store_logo_size || '40px' }}
            />
          ) : (
            <p className="font-bold tracking-tight text-3xl" style={{ fontFamily: stack(theme.headingFont) }}>
              {settings?.store_name || 'Your Store'}
            </p>
          )}
          {(f.tagline || settings?.store_tagline) && (
            <p className="text-sm mt-3 leading-relaxed max-w-md mx-auto" style={{ color: scheme.muted }}>
              {f.tagline || settings?.store_tagline}
            </p>
          )}
          {f.showNewsletter !== false && (
            <div className="max-w-sm mx-auto mt-7">
              <FooterNewsletter scheme={scheme} accent={accent} theme={theme} ctx={ctx} />
            </div>
          )}
          {flatLinks.length > 0 && (
            <nav className="mt-9 flex items-center justify-center gap-x-7 gap-y-2 flex-wrap text-sm">
              {flatLinks.map((l, j) => (
                <a
                  key={j}
                  href={ctx?.editable ? undefined : withBase(l.href, ctx)}
                  className="opacity-80 hover:opacity-100"
                >
                  {l.label}
                </a>
              ))}
            </nav>
          )}
          <SocialRow socials={f.socials} scheme={scheme} ctx={ctx} className="justify-center mt-6" />
        </div>
        {bottomBar}
      </>,
      '',
      { background: scheme.bg, color: scheme.text, fontFamily: stack(theme.bodyFont) },
    );
  }

  return chromeShell(
    ctx,
    'footer',
    <>
      <div className="mx-auto px-6 py-12 sf-footer-grid" style={{ maxWidth: theme.container }}>
        {/* Brand + contact + socials */}
        <div className="col-span-2 sm:col-span-1">
          {settings?.store_logo ? (
            <img
              src={settings.store_logo}
              alt={settings?.store_name || 'logo'}
              style={{ height: settings?.store_logo_size || '32px' }}
            />
          ) : (
            <p className="font-bold tracking-tight text-xl" style={{ fontFamily: stack(theme.headingFont) }}>
              {settings?.store_name || 'Your Store'}
            </p>
          )}
          <p className="text-xs mt-2.5 leading-relaxed" style={{ color: scheme.muted }}>
            {f.tagline || settings?.store_tagline || ''}
          </p>
          {f.showContact !== false && (
            <ul className="mt-4 space-y-2 text-xs" style={{ color: scheme.muted }}>
              {settings?.store_address ? (
                <li className="flex items-start gap-2">
                  <I.mapPin size={13} className="shrink-0 mt-0.5" />
                  <span className="leading-relaxed" style={{ color: scheme.text }}>
                    {settings.store_address}
                  </span>
                </li>
              ) : null}
              {settings?.store_phone ? (
                <li className="flex items-center gap-2">
                  <I.phone size={13} className="shrink-0" />
                  <a
                    href={ctx?.editable ? undefined : `tel:${settings.store_phone}`}
                    style={{ color: scheme.text }}
                  >
                    {settings.store_phone}
                  </a>
                </li>
              ) : null}
              {settings?.store_email ? (
                <li className="flex items-center gap-2">
                  <I.mail size={13} className="shrink-0" />
                  <a
                    href={ctx?.editable ? undefined : `mailto:${settings.store_email}`}
                    style={{ color: scheme.text }}
                  >
                    {settings.store_email}
                  </a>
                </li>
              ) : null}
            </ul>
          )}
          <SocialRow socials={f.socials} scheme={scheme} ctx={ctx} className="mt-4" />
          {settings?.abn_acn ? (
            <p className="text-[10px] mt-3 font-mono" style={{ color: scheme.muted }}>
              ABN/ACN {settings.abn_acn}
            </p>
          ) : null}
        </div>

        {/* Link columns */}
        {columns.slice(0, 3).map((col, i) => (
          <div key={i}>
            <p className="text-sm font-bold mb-3.5" style={{ fontFamily: stack(theme.headingFont) }}>
              {col.title}
            </p>
            <ul className="space-y-2.5 text-sm">
              {(col.links || []).map((l, j) => (
                <li key={j}>
                  <a
                    href={ctx?.editable ? undefined : withBase(l.href, ctx)}
                    className="opacity-80 hover:opacity-100"
                  >
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}

        {/* Newsletter */}
        {f.showNewsletter !== false && (
          <div className="col-span-2 sm:col-span-1">
            <p className="text-sm font-bold mb-1.5" style={{ fontFamily: stack(theme.headingFont) }}>
              Newsletter sign up
            </p>
            <p className="text-xs leading-relaxed" style={{ color: scheme.muted }}>
              Receive the latest updates about our products and promotions.
            </p>
            <FooterNewsletter scheme={scheme} accent={accent} theme={theme} ctx={ctx} />
          </div>
        )}
      </div>
      {bottomBar}
    </>,
    '',
    { background: scheme.bg, color: scheme.text, fontFamily: stack(theme.bodyFont) },
  );
}

function SocialRow({ socials, scheme, ctx, className }) {
  if (!socials?.length) return null;
  return (
    <div className={cn('flex items-center gap-2', className)}>
      {socials.map((s, i) => {
        const Ic = I[s.platform] || I.globe;
        return (
          <a
            key={i}
            href={ctx?.editable ? undefined : s.url}
            target="_blank"
            rel="noreferrer"
            aria-label={s.platform}
            className="w-8 h-8 rounded-full flex items-center justify-center hover:opacity-80 transition-opacity"
            style={{ background: `${scheme.text}10`, color: scheme.text }}
          >
            <Ic size={14} />
          </a>
        );
      })}
    </div>
  );
}

export { buttonStyle };

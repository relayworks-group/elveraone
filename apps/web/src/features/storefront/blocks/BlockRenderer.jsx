import { useState } from 'react';
import { I } from '@/components/ui/icon';
import { cn } from '@/lib/cn';
import { resolveBlockStyle, isDarkBg } from './style.js';

/**
 * Block renderer — pure presentational. Takes a `blocks` array (the API's
 * page shape) and renders each one. Optional `navigation` / `footer` give
 * the page a nav + footer chrome consistent across pages.
 *
 * Each block's `style` (a small set of overrides) maps onto the outer
 * container via `resolveBlockStyle()`. Per-type defaults live below.
 */
export function BlockRenderer({
  blocks = [],
  navigation,
  footer,
  settings,
  onBlockClick,
  selectedId,
  products,
  categories,
  // When set (public site), product/category tiles become links under this
  // path base, e.g. "/store/acme". Absent in the editor preview → tiles are
  // non-navigating so clicks select the block instead.
  storeBase,
}) {
  return (
    <div className="bg-white text-slate-900">
      {navigation ? (
        <NavigationBar settings={settings} navigation={navigation} storeBase={storeBase} />
      ) : null}
      {blocks.map((block) => {
        const Comp = BLOCKS_BY_TYPE[block.type];
        if (!Comp) return null;
        return (
          <BlockShell
            key={block.id}
            block={block}
            isSelected={selectedId === block.id}
            onClick={onBlockClick}
          >
            <Comp
              block={block}
              products={products}
              categories={categories}
              settings={settings}
              storeBase={storeBase}
            />
          </BlockShell>
        );
      })}
      {footer ? <Footer settings={settings} footer={footer} /> : null}
    </div>
  );
}

function BlockShell({ block, isSelected, onClick, children }) {
  const handleClick = (e) => {
    if (!onClick) return;
    e.preventDefault();
    onClick(block.id);
  };
  return (
    <section
      onClick={handleClick}
      className={cn(
        'relative outline-2 outline-offset-[-2px] transition-colors',
        onClick ? 'cursor-pointer' : '',
        isSelected ? 'outline-slate-900' : 'outline-transparent hover:outline-slate-200',
      )}
    >
      {children}
    </section>
  );
}

// ─── Navigation + Footer chrome ───
function NavigationBar({ settings, storeBase }) {
  const links = Array.isArray(settings?.navigation_links) ? settings.navigation_links : [];
  const homeHref = storeBase || undefined;
  const cartHref = storeBase ? `${storeBase}/cart` : undefined;
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="max-w-6xl mx-auto px-6 py-4 flex items-center gap-6">
        <a
          href={homeHref}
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
          {links.length === 0 ? (
            <>
              <a href={homeHref} className="hover:text-slate-900">
                Shop
              </a>
              <a className="hover:text-slate-900">About</a>
              <a className="hover:text-slate-900">Contact</a>
            </>
          ) : (
            links.map((l, i) => (
              <a key={i} href={l.url} className="hover:text-slate-900">
                {l.label}
              </a>
            ))
          )}
        </nav>
        <div className="flex items-center gap-3">
          <button className="w-9 h-9 rounded-md hover:bg-slate-100 inline-flex items-center justify-center text-slate-700">
            <I.search size={15} />
          </button>
          <a
            href={cartHref}
            className="w-9 h-9 rounded-md hover:bg-slate-100 inline-flex items-center justify-center text-slate-700"
          >
            <I.cart size={15} />
          </a>
        </div>
      </div>
    </header>
  );
}

function Footer({ settings }) {
  const links = Array.isArray(settings?.navigation_links) ? settings.navigation_links : [];
  return (
    <footer className="border-t border-slate-200 bg-slate-50">
      <div className="max-w-6xl mx-auto px-6 py-10 grid grid-cols-1 md:grid-cols-4 gap-6">
        <div>
          <p className="text-sm font-bold text-slate-900">{settings?.store_name || 'Your Store'}</p>
          {settings?.store_tagline ? (
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">{settings.store_tagline}</p>
          ) : null}
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">Shop</p>
          <ul className="space-y-1 text-sm text-slate-700">
            {links.slice(0, 4).map((l, i) => (
              <li key={i}>
                <a href={l.url} className="hover:text-slate-900">
                  {l.label}
                </a>
              </li>
            ))}
            {links.length === 0 && (
              <>
                <li>
                  <a className="hover:text-slate-900">All products</a>
                </li>
                <li>
                  <a className="hover:text-slate-900">New arrivals</a>
                </li>
              </>
            )}
          </ul>
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">Contact</p>
          <ul className="space-y-1 text-sm text-slate-700">
            {settings?.store_email ? <li>{settings.store_email}</li> : null}
            {settings?.store_phone ? <li>{settings.store_phone}</li> : null}
            {settings?.store_address ? (
              <li className="text-xs leading-relaxed">{settings.store_address}</li>
            ) : null}
          </ul>
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">Legal</p>
          <p className="text-xs text-slate-500 leading-relaxed">
            {settings?.footer_text ||
              `© ${new Date().getFullYear()} ${settings?.store_name || 'Your Store'}. All rights reserved.`}
          </p>
          {settings?.abn_acn ? (
            <p className="text-[11px] text-slate-400 mt-1">ABN/ACN {settings.abn_acn}</p>
          ) : null}
        </div>
      </div>
    </footer>
  );
}

// ─── Individual blocks ───
function HeroBlock({ block }) {
  const d = block.data || {};
  const align = d.alignment || 'center';
  // Vertical placement of the content within the hero's min-height. Maps to
  // flex justify-content on the outer flex column.
  const v = d.vertical_align || 'middle';
  const justify = v === 'top' ? 'justify-start' : v === 'bottom' ? 'justify-end' : 'justify-center';
  const style = resolveBlockStyle(block.style, {
    bg_color: '#0f172a',
    text_color: '#ffffff',
    padding_y: '5rem',
    height: '320px',
  });
  const dark = isDarkBg(style.backgroundColor);
  return (
    <div
      className={cn('relative px-6 overflow-hidden flex flex-col', justify)}
      style={{
        ...style,
        textAlign: align,
        backgroundImage: d.image
          ? `linear-gradient(135deg, rgba(15,23,42,0.55), rgba(15,23,42,0.55)), url(${d.image})`
          : undefined,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      <div className={cn('max-w-3xl', align === 'center' && 'mx-auto', align === 'right' && 'ml-auto')}>
        {d.heading ? (
          <h1
            className="text-4xl md:text-5xl font-bold tracking-tight leading-tight"
            style={{ letterSpacing: '-0.025em' }}
          >
            {d.heading}
          </h1>
        ) : null}
        {d.subheading ? (
          <p
            className={cn(
              'mt-4 text-lg leading-relaxed',
              dark || d.image ? 'text-white/85' : 'text-slate-600',
            )}
          >
            {d.subheading}
          </p>
        ) : null}
        {d.cta_label ? (
          <a
            href={d.cta_url || '#'}
            className={cn(
              'inline-flex items-center mt-7 px-5 h-11 rounded-md font-semibold text-sm',
              dark || d.image
                ? 'bg-white text-slate-900 hover:bg-slate-100'
                : 'bg-slate-900 text-white hover:bg-slate-800',
            )}
          >
            {d.cta_label}
          </a>
        ) : null}
      </div>
    </div>
  );
}

function ProductsBlock({ block, products, storeBase }) {
  const d = block.data || {};
  const style = resolveBlockStyle(block.style, { padding_y: '4rem' });
  const cols = Math.min(Math.max(d.columns || 3, 1), 6);
  const list = pickProducts(products, d);
  return (
    <div className="px-6" style={style}>
      <div className="max-w-6xl mx-auto">
        {d.heading ? (
          <h2
            className="text-3xl font-bold tracking-tight mb-8 text-center"
            style={{ letterSpacing: '-0.02em' }}
          >
            {d.heading}
          </h2>
        ) : null}
        <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {list.length === 0
            ? Array.from({ length: cols }).map((_, i) => <ProductTilePlaceholder key={i} />)
            : list.map((p) => <ProductTile key={p.id} product={p} storeBase={storeBase} />)}
        </div>
      </div>
    </div>
  );
}

function pickProducts(products, d) {
  const all = Array.isArray(products) ? products : [];
  const limit = d.limit || 6;
  if (Array.isArray(d.product_ids) && d.product_ids.length > 0) {
    return d.product_ids
      .map((id) => all.find((p) => p.id === id))
      .filter(Boolean)
      .slice(0, limit);
  }
  let copy = all.filter((p) => p.is_active !== false);
  switch (d.sort_by) {
    case 'price_asc':
      copy = copy.sort((a, b) => Number(a.price) - Number(b.price));
      break;
    case 'price_desc':
      copy = copy.sort((a, b) => Number(b.price) - Number(a.price));
      break;
    case 'manual':
      break;
    case 'newest':
    default:
      copy = copy.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
  }
  return copy.slice(0, limit);
}

function ProductTile({ product, storeBase }) {
  const img = product.image_url || product.images?.[0];
  const href = storeBase ? `${storeBase}/product/${product.id}` : undefined;
  return (
    <a className="group block" href={href}>
      <div className="aspect-square bg-slate-100 rounded-md overflow-hidden">
        {img ? (
          <img
            src={img}
            alt={product.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-slate-300">
            <I.image size={28} />
          </div>
        )}
      </div>
      <p className="text-sm font-semibold mt-2 truncate">{product.name}</p>
      <p className="text-xs text-slate-500 font-mono">${Number(product.price || 0).toFixed(2)}</p>
    </a>
  );
}

function ProductTilePlaceholder() {
  return (
    <div className="opacity-60">
      <div className="aspect-square bg-slate-100 rounded-md flex items-center justify-center text-slate-300">
        <I.image size={24} />
      </div>
      <p className="text-sm font-semibold mt-2">Product name</p>
      <p className="text-xs text-slate-500 font-mono">$0.00</p>
    </div>
  );
}

function CategoriesBlock({ block, categories, storeBase }) {
  const d = block.data || {};
  const style = resolveBlockStyle(block.style, { padding_y: '4rem' });
  const cols = Math.min(Math.max(d.columns || 3, 1), 6);
  const all = Array.isArray(categories) ? categories : [];
  const list =
    Array.isArray(d.category_ids) && d.category_ids.length
      ? d.category_ids.map((id) => all.find((c) => c.id === id)).filter(Boolean)
      : all.slice(0, 6);
  return (
    <div className="px-6" style={style}>
      <div className="max-w-6xl mx-auto">
        {d.heading ? (
          <h2
            className="text-3xl font-bold tracking-tight mb-8 text-center"
            style={{ letterSpacing: '-0.02em' }}
          >
            {d.heading}
          </h2>
        ) : null}
        <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {list.length === 0
            ? Array.from({ length: cols }).map((_, i) => (
                <div
                  key={i}
                  className="aspect-[5/3] rounded-md bg-slate-100 flex items-center justify-center text-slate-400 text-sm"
                >
                  Category
                </div>
              ))
            : list.map((c) => (
                <a
                  key={c.id}
                  href={storeBase ? `${storeBase}/category/${c.slug}` : undefined}
                  className="group block aspect-[5/3] rounded-md bg-slate-900 text-white relative overflow-hidden"
                >
                  <div className="absolute inset-0 bg-gradient-to-br from-slate-700 to-slate-900 opacity-90 group-hover:opacity-100 transition-opacity" />
                  <div className="relative h-full flex items-end p-5">
                    <p className="text-lg font-semibold tracking-tight">{c.name}</p>
                  </div>
                </a>
              ))}
        </div>
      </div>
    </div>
  );
}

function TextBlock({ block }) {
  const d = block.data || {};
  const style = resolveBlockStyle(block.style, { padding_y: '3.5rem' });
  return (
    <div className="px-6" style={style}>
      <div
        className={cn(
          'max-w-3xl',
          d.alignment === 'center' && 'mx-auto text-center',
          d.alignment === 'right' && 'ml-auto text-right',
        )}
      >
        {d.heading ? (
          <h2 className="text-3xl font-bold tracking-tight mb-3" style={{ letterSpacing: '-0.02em' }}>
            {d.heading}
          </h2>
        ) : null}
        {d.body ? (
          <p className="text-base text-slate-600 leading-relaxed whitespace-pre-wrap">{d.body}</p>
        ) : null}
      </div>
    </div>
  );
}

function ImageTextBlock({ block }) {
  const d = block.data || {};
  const style = resolveBlockStyle(block.style, { padding_y: '4rem' });
  const reverse = d.image_position === 'right';
  return (
    <div className="px-6" style={style}>
      <div
        className={cn(
          'max-w-6xl mx-auto grid md:grid-cols-2 gap-10 items-center',
          reverse && 'md:[&>*:first-child]:order-2',
        )}
      >
        <div className="aspect-[5/4] bg-slate-100 rounded-md overflow-hidden">
          {d.image ? (
            <img src={d.image} alt={d.heading || ''} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-slate-300">
              <I.image size={32} />
            </div>
          )}
        </div>
        <div>
          {d.heading ? (
            <h2 className="text-3xl font-bold tracking-tight mb-3" style={{ letterSpacing: '-0.02em' }}>
              {d.heading}
            </h2>
          ) : null}
          {d.body ? (
            <p className="text-base text-slate-600 leading-relaxed whitespace-pre-wrap">{d.body}</p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function FeaturesBlock({ block }) {
  const d = block.data || {};
  const style = resolveBlockStyle(block.style, { padding_y: '4rem' });
  const items = Array.isArray(d.items) ? d.items : [];
  return (
    <div className="px-6" style={style}>
      <div className="max-w-6xl mx-auto">
        {d.heading ? (
          <h2
            className="text-3xl font-bold tracking-tight mb-8 text-center"
            style={{ letterSpacing: '-0.02em' }}
          >
            {d.heading}
          </h2>
        ) : null}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {items.map((it, i) => {
            const Ic = I[it.icon] || I.check;
            return (
              <div key={i} className="text-center">
                <div className="w-12 h-12 rounded-full bg-slate-100 mx-auto flex items-center justify-center mb-3">
                  <Ic size={18} className="text-slate-700" />
                </div>
                <p className="text-base font-bold text-slate-900">{it.title}</p>
                <p className="text-sm text-slate-500 mt-1 leading-relaxed">{it.body}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function FeaturedProductBlock({ block, products, storeBase }) {
  const d = block.data || {};
  const style = resolveBlockStyle(block.style, { padding_y: '4rem' });
  const product = (Array.isArray(products) ? products : []).find((p) => p.id === d.product_id);
  const layout = d.layout || 'split';
  const href = storeBase && product ? `${storeBase}/product/${product.id}` : undefined;
  return (
    <div className="px-6" style={style}>
      <div className="max-w-6xl mx-auto">
        {!product ? (
          <div className="border border-dashed border-slate-200 rounded-md p-10 text-center text-slate-400 text-sm">
            Pick a product to feature.
          </div>
        ) : layout === 'split' ? (
          <div className="grid md:grid-cols-2 gap-10 items-center">
            <div className="aspect-square bg-slate-100 rounded-md overflow-hidden">
              {product.image_url ? (
                <img src={product.image_url} alt={product.name} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-300">
                  <I.image size={36} />
                </div>
              )}
            </div>
            <div>
              <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-slate-500">Featured</p>
              <h2 className="text-3xl font-bold tracking-tight mt-2" style={{ letterSpacing: '-0.02em' }}>
                {product.name}
              </h2>
              <p className="text-2xl font-mono mt-2">${Number(product.price || 0).toFixed(2)}</p>
              {product.description ? (
                <p className="text-base text-slate-600 leading-relaxed mt-4 whitespace-pre-wrap">
                  {product.description}
                </p>
              ) : null}
              <a
                href={href}
                className="inline-flex items-center gap-1.5 mt-6 px-5 h-11 rounded-md bg-slate-900 text-white font-semibold text-sm"
              >
                View product <I.arrowRight size={14} />
              </a>
            </div>
          </div>
        ) : (
          <div className="text-center max-w-3xl mx-auto">
            <div className="aspect-[16/9] bg-slate-100 rounded-md overflow-hidden mb-6">
              {product.image_url ? (
                <img src={product.image_url} alt={product.name} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-300">
                  <I.image size={36} />
                </div>
              )}
            </div>
            <h2 className="text-3xl font-bold tracking-tight" style={{ letterSpacing: '-0.02em' }}>
              {product.name}
            </h2>
            <p className="text-2xl font-mono mt-2">${Number(product.price || 0).toFixed(2)}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function FaqBlock({ block }) {
  // Controlled accordion. Previous version used native <details>/<summary>,
  // which was being neutralised by BlockShell's `e.preventDefault()` (the
  // editor preview swallows the click to select the block instead). The
  // controlled version stops propagation on the toggle so the question
  // expands while still letting clicks outside the question select the
  // block in the editor.
  const d = block.data || {};
  const style = resolveBlockStyle(block.style, { padding_y: '4rem' });
  const items = Array.isArray(d.items) ? d.items : [];
  // First item open by default, like most storefront FAQs.
  const [openIdx, setOpenIdx] = useState(0);
  return (
    <div className="px-6" style={style}>
      <div className="max-w-3xl mx-auto">
        {d.heading ? (
          <h2
            className="text-3xl font-bold tracking-tight mb-6 text-center"
            style={{ letterSpacing: '-0.02em' }}
          >
            {d.heading}
          </h2>
        ) : null}
        <div className="divide-y divide-slate-200 border-y border-slate-200">
          {items.map((it, i) => {
            const isOpen = openIdx === i;
            return (
              <div key={i}>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpenIdx(isOpen ? -1 : i);
                  }}
                  className="w-full flex items-center justify-between gap-4 py-4 text-left text-base font-semibold text-slate-900"
                >
                  <span className="flex-1">{it.question}</span>
                  <span
                    className={cn(
                      'w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-all',
                      isOpen ? 'bg-slate-900 text-white rotate-180' : 'bg-slate-100 text-slate-500',
                    )}
                  >
                    <I.chevDown size={13} />
                  </span>
                </button>
                {isOpen && it.answer ? (
                  <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-wrap pb-4 -mt-1 pr-10">
                    {it.answer}
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function HotspotImageBlock({ block, products }) {
  const d = block.data || {};
  const style = resolveBlockStyle(block.style, { padding_y: '4rem' });
  const all = Array.isArray(products) ? products : [];
  return (
    <div className="px-6" style={style}>
      <div className="max-w-6xl mx-auto">
        <div className="relative aspect-[16/9] bg-slate-100 rounded-md overflow-hidden">
          {d.image ? (
            <img src={d.image} alt="" className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-slate-300">
              <I.image size={36} />
            </div>
          )}
          {(d.hotspots || []).map((h, i) => {
            const product = all.find((p) => p.id === h.product_id);
            return (
              <button
                key={i}
                className="absolute -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white shadow-lg border-2 border-slate-900 flex items-center justify-center text-slate-900 hover:scale-110 transition-transform"
                style={{ left: `${h.x}%`, top: `${h.y}%` }}
                title={product ? product.name : 'Product'}
              >
                <I.plus size={14} />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const BLOCKS_BY_TYPE = {
  hero: HeroBlock,
  products: ProductsBlock,
  categories: CategoriesBlock,
  text: TextBlock,
  image_text: ImageTextBlock,
  features: FeaturesBlock,
  featured_product: FeaturedProductBlock,
  faq: FaqBlock,
  hotspot_image: HotspotImageBlock,
};

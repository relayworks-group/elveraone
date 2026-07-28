import { useEffect, useMemo, useState } from 'react';
import { sectionVisibility, deviceVisibilityClass, alignOverrideClass } from '@elvera/shared';
import { I } from '@/components/ui/icon';
import { cn } from '@/lib/cn';
import { useTheme, schemeOf, stack, sectionPad, shadowCss, buttonStyle, tint } from './theme';
import { RichText } from './RichText';
import { Editable } from './Editable';

/**
 * Inline canvas editing (EPIC 13.1) — `ctx.onEditText` is supplied by the
 * editor and absent on the public site, so these helpers collapse to
 * plain rendering there.
 */
function canEditInline(ctx) {
  return Boolean(ctx?.editable && ctx?.onEditText);
}
/** Commit handler for a field on an inner block. */
function editBlock(ctx, sectionId, blockId, field) {
  return (value) => ctx.onEditText?.({ sectionId, blockId, field, value });
}
/** Commit handler for a field in a section's own settings. */
function editSetting(ctx, sectionId, field) {
  return (value) => ctx.onEditText?.({ sectionId, field, value });
}

/**
 * Section renderer — one component per section type, themed via the
 * scheme tokens. Used identically by the editor canvas and the live
 * store; `ctx` carries the runtime differences:
 *
 *   { editable, storeBase, products, categories, onAddToCart,
 *     onNewsletter, onContact, onSelectBlock, selectedBlockId }
 */

// ─── Inner blocks ───────────────────────────────────────────────────
function blockShellProps(ctx, sectionId, block) {
  if (!ctx?.editable) return {};
  const isSel = ctx.selectedBlockId === block.id;
  return {
    onClick: (e) => {
      e.preventDefault();
      e.stopPropagation();
      ctx.onSelectBlock?.(sectionId, block.id);
    },
    className: cn(
      'cursor-pointer rounded outline-2 outline-offset-2 transition-[outline-color]',
      isSel ? 'outline-sky-500' : 'outline-transparent hover:outline-sky-300/60',
    ),
  };
}

export function InnerBlock({ block, section, scheme, ctx, align = 'inherit' }) {
  const theme = useTheme();
  const shell = blockShellProps(ctx, section.id, block);
  switch (block.type) {
    case 'heading': {
      const sizes = { sm: 'text-xl', md: 'text-3xl', xl: 'text-4xl md:text-5xl' };
      return (
        <Editable
          as="h2"
          {...shell}
          editable={canEditInline(ctx)}
          value={block.text}
          onCommit={editBlock(ctx, section.id, block.id, 'text')}
          className={cn(
            sizes[block.size] || sizes.xl,
            'font-bold tracking-tight leading-tight',
            shell.className,
          )}
          style={{ fontFamily: stack(theme.headingFont), textAlign: align }}
        />
      );
    }
    case 'text': {
      const style = {
        '--sf-muted-local': scheme.muted,
        textAlign: align,
        ...(align === 'center' ? { marginLeft: 'auto', marginRight: 'auto' } : {}),
      };
      // A block the merchant has formatted carries a `doc`; one that has
      // never met the rich-text toolbar renders from the plain string
      // exactly as before, so no existing page changes appearance.
      if (block.doc) {
        return (
          <div
            {...shell}
            className={cn('sf-muted text-base max-w-2xl', shell.className)}
            style={style}
            data-block-plain={block.text || ''}
          >
            <RichText doc={block.doc} scheme={scheme} />
          </div>
        );
      }
      return (
        <Editable
          as="p"
          {...shell}
          editable={canEditInline(ctx)}
          multiline
          value={block.text}
          onCommit={editBlock(ctx, section.id, block.id, 'text')}
          className={cn('sf-muted text-base leading-relaxed whitespace-pre-wrap max-w-2xl', shell.className)}
          style={style}
        />
      );
    }
    case 'button': {
      const href = ctx?.editable ? undefined : resolveHref(block.href, ctx);
      return (
        <Editable
          as="a"
          {...shell}
          href={href}
          editable={canEditInline(ctx)}
          value={block.text}
          onCommit={editBlock(ctx, section.id, block.id, 'text')}
          className={cn(
            'inline-flex items-center justify-center h-11 px-6 text-sm font-semibold hover:opacity-90 transition-opacity',
            shell.className,
          )}
          style={{ ...buttonStyle(theme, scheme, block.style === 'ghost' ? 'ghost' : 'primary') }}
        />
      );
    }
    case 'icon_item': {
      const Ic = I[block.ic] || I.check;
      const inline = canEditInline(ctx);
      return (
        <div {...shell} className={cn('text-center', shell.className)}>
          <span
            className="w-12 h-12 rounded-full mx-auto flex items-center justify-center mb-3"
            style={{ background: `${scheme.text}12`, color: scheme.text }}
          >
            <Ic size={18} />
          </span>
          <Editable
            as="p"
            editable={inline}
            value={block.text}
            onCommit={editBlock(ctx, section.id, block.id, 'text')}
            className="text-base font-bold"
          />
          {block.sub || inline ? (
            <Editable
              as="p"
              editable={inline}
              multiline
              value={block.sub}
              onCommit={editBlock(ctx, section.id, block.id, 'sub')}
              className="text-sm mt-1 leading-relaxed"
              style={{ color: scheme.muted }}
            />
          ) : null}
        </div>
      );
    }
    case 'quote':
      return (
        <figure
          {...shell}
          className={cn('p-6 h-full flex flex-col', shell.className)}
          style={{
            background: scheme.bg,
            border: `1px solid ${scheme.text}14`,
            borderRadius: theme.radius,
            boxShadow: shadowCss(theme),
          }}
        >
          <Stars scheme={scheme} />
          <blockquote className="text-[15px] leading-relaxed mt-3 flex-1">
            {'“'}
            <Editable
              editable={canEditInline(ctx)}
              multiline
              value={block.text}
              onCommit={editBlock(ctx, section.id, block.id, 'text')}
            />
            {'”'}
          </blockquote>
          {(block.name || block.role) && (
            <figcaption
              className="mt-4 pt-4 flex items-center gap-2.5"
              style={{ borderTop: `1px solid ${scheme.text}12` }}
            >
              {block.name ? (
                <span
                  className="w-7 h-7 rounded-full grid place-items-center text-[11px] font-semibold shrink-0"
                  style={{ background: `${scheme.text}10`, color: scheme.text }}
                >
                  {block.name.trim()[0]?.toUpperCase()}
                </span>
              ) : null}
              <span className="text-[13px] font-medium" style={{ color: scheme.text }}>
                {block.name}
              </span>
              {block.role ? (
                <span className="text-[12px]" style={{ color: scheme.muted }}>
                  · {block.role}
                </span>
              ) : null}
            </figcaption>
          )}
        </figure>
      );
    case 'logo':
      return block.image ? (
        <img
          {...shell}
          src={block.image}
          alt={block.text}
          className={cn('h-7 opacity-70', shell.className)}
        />
      ) : (
        <span
          {...shell}
          className={cn('text-sm font-bold tracking-[0.18em] opacity-60', shell.className)}
          style={{ fontFamily: stack(theme.headingFont) }}
        >
          {block.text}
        </span>
      );
    case 'image':
      return (
        <div
          {...shell}
          className={cn('aspect-square overflow-hidden', shell.className)}
          style={{ borderRadius: theme.radius, background: `${scheme.text}0d` }}
        >
          {block.url ? (
            <img src={block.url} alt={block.alt || ''} className="w-full h-full object-cover" />
          ) : (
            <span className="w-full h-full flex items-center justify-center" style={{ color: scheme.muted }}>
              <I.image size={28} />
            </span>
          )}
        </div>
      );
    default:
      return null;
  }
}

function resolveHref(href, ctx) {
  if (!href) return undefined;
  if (/^https?:\/\//.test(href)) return href;
  const base = ctx?.storeBase || '';
  return `${base}${href.startsWith('/') ? href : `/${href}`}`;
}

function blocksOf(section, types) {
  return (section.blocks || []).filter((b) => types.includes(b.type));
}

// ─── Commerce helpers ───────────────────────────────────────────────
function effectivePrice(p) {
  return p.sale_price != null && Number(p.sale_price) > 0 && Number(p.sale_price) < Number(p.price)
    ? Number(p.sale_price)
    : Number(p.price) || 0;
}

// Production product card: hover image-zoom, Sale/New/Sold-out pills, a
// slide-up quick-add button, and a title that warms to the accent on hover.
function ProductCard({ product, scheme, ctx }) {
  const theme = useTheme();
  const img = product.image_url || product.images?.[0];
  const onSale =
    product.sale_price != null &&
    Number(product.sale_price) > 0 &&
    Number(product.sale_price) < Number(product.price);
  const soldOut = product.in_stock === false;
  const isNew = product.created_at && Date.now() - new Date(product.created_at).getTime() < 21 * 864e5;
  const href = ctx?.editable ? undefined : `${ctx?.storeBase || ''}/product/${product.id}`;
  const hasVariations = product.has_variations;
  const accent = ctx?.accent || scheme;

  const quickAdd = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (ctx?.editable) return;
    // Products with options go to the detail page to pick one.
    if (hasVariations) {
      window.location.assign(href);
      return;
    }
    ctx?.onAddToCart?.(product);
  };

  return (
    <a href={href} className="group/card flex flex-col">
      <div
        className="relative overflow-hidden aspect-square"
        style={{ borderRadius: theme.radius, background: `${scheme.text}08`, boxShadow: shadowCss(theme) }}
      >
        {img ? (
          <img
            src={img}
            alt={product.name}
            loading="lazy"
            className="w-full h-full object-cover transition-transform duration-500 group-hover/card:scale-[1.04]"
          />
        ) : (
          <span className="w-full h-full flex items-center justify-center" style={{ color: scheme.muted }}>
            <I.image size={26} />
          </span>
        )}

        {/* badges */}
        <div className="absolute top-3 left-3 flex flex-col gap-1.5">
          {onSale && !soldOut && (
            <Pill style={{ background: accent.btnBg, color: accent.btnText }}>Sale</Pill>
          )}
          {isNew && !onSale && !soldOut && (
            <Pill style={{ background: scheme.text, color: scheme.bg }}>New</Pill>
          )}
        </div>

        {soldOut ? (
          <span className="absolute inset-0 grid place-items-center bg-white/55">
            <Pill style={{ background: scheme.bg, color: scheme.text, border: `1px solid ${scheme.text}22` }}>
              Sold out
            </Pill>
          </span>
        ) : (
          <div className="absolute inset-x-3 bottom-3 translate-y-2 opacity-0 group-hover/card:translate-y-0 group-hover/card:opacity-100 transition-all duration-300">
            <button
              type="button"
              onClick={quickAdd}
              className="w-full h-10 inline-flex items-center justify-center gap-1.5 text-[13px] font-semibold shadow-md hover:opacity-95"
              style={{ background: scheme.bg, color: scheme.text, borderRadius: theme.button.radius }}
            >
              {hasVariations ? (
                <>
                  Choose options <I.arrowRight size={13} />
                </>
              ) : (
                <>
                  <I.plus size={14} /> Add to bag
                </>
              )}
            </button>
          </div>
        )}
      </div>

      <p
        className="text-[15px] font-medium mt-3 leading-snug tracking-tight transition-colors group-hover/card:opacity-70 truncate"
        style={{ color: scheme.text }}
      >
        {product.name}
      </p>
      <p className="text-sm mt-0.5 tabular-nums" style={{ color: scheme.text }}>
        <span className="font-semibold">${effectivePrice(product).toFixed(2)}</span>
        {onSale && (
          <span className="ml-2 line-through text-[13px]" style={{ color: scheme.muted }}>
            ${Number(product.price || 0).toFixed(2)}
          </span>
        )}
      </p>
    </a>
  );
}

// ─── Production typography primitives ───────────────────────────────
// Rating stars are conventionally amber regardless of theme — instantly
// readable as a rating on any colour scheme.
function Stars({ value = 5, size = 14, className = '' }) {
  return (
    <span className={cn('inline-flex items-center gap-0.5', className)}>
      {[1, 2, 3, 4, 5].map((i) => (
        <I.star
          key={i}
          size={size}
          style={{ color: '#E0A53B', fill: i <= Math.round(value) ? '#E0A53B' : 'transparent' }}
        />
      ))}
    </span>
  );
}

function Pill({ children, className = '', style }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 px-2.5 h-6 rounded-full text-[11px] font-semibold tracking-tight',
        className,
      )}
      style={style}
    >
      {children}
    </span>
  );
}

function Eyebrow({ children, scheme, className = '' }) {
  const theme = useTheme();
  if (!children) return null;
  return (
    <p
      // .sf-muted so the colour follows a per-breakpoint scheme override
      // instead of freezing the desktop scheme's ink (EPIC 13.8).
      className={cn('sf-muted font-mono uppercase tracking-[0.22em] text-[11px]', className)}
      style={{ '--sf-muted-local': scheme.muted, fontFamily: stack(theme.bodyFont) }}
    >
      {children}
    </p>
  );
}

/**
 * Production section header: eyebrow + serif heading (negative tracking),
 * left or centred, with an optional right-aligned action slot.
 *
 * Passing `section` + `ctx` makes both fields editable directly on the
 * canvas (EPIC 13.1) — most section types get inline editing from this
 * one component.
 */
function SectionHead({ eyebrow, heading, align = 'center', scheme, action, section, ctx }) {
  const theme = useTheme();
  const inline = Boolean(section && canEditInline(ctx));
  // While editing, empty fields still need somewhere to click.
  if (!eyebrow && !heading && !action && !inline) return null;
  const centered = align === 'center';
  return (
    <div
      className={cn(
        'sf-alignable mb-9 gap-5',
        centered ? 'text-center' : 'flex items-end justify-between flex-wrap',
      )}
    >
      <div className={centered ? 'max-w-2xl mx-auto' : ''}>
        {eyebrow || inline ? (
          <Eyebrow scheme={scheme} className="mb-3">
            <Editable
              editable={inline}
              value={eyebrow}
              onCommit={editSetting(ctx, section?.id, 'eyebrow')}
              className={cn(!eyebrow && inline && 'opacity-40')}
            />
          </Eyebrow>
        ) : null}
        {heading || inline ? (
          <Editable
            as="h2"
            editable={inline}
            value={heading}
            onCommit={editSetting(ctx, section?.id, 'heading')}
            className="sf-fg text-3xl sm:text-[34px] font-bold leading-[1.08]"
            style={{
              fontFamily: stack(theme.headingFont),
              '--sf-fg-local': scheme.text,
              letterSpacing: '-0.025em',
            }}
          />
        ) : null}
      </div>
      {action && !centered ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

function pickGridProducts(ctx, s) {
  const all = Array.isArray(ctx?.products) ? ctx.products : [];
  if (s.source === 'manual') {
    return (s.product_ids || [])
      .map((id) => all.find((p) => p.id === id))
      .filter(Boolean)
      .slice(0, s.count || 8);
  }
  let list = all.filter((p) => p.visible_website !== false);
  if (s.source === 'category' && s.category_id) list = list.filter((p) => p.category_id === s.category_id);
  // Tag binding (EPIC 13.14) — the grid stays current as products are
  // tagged and untagged, rather than freezing a hand-picked id list.
  // Matched case-insensitively: merchants type tags freehand.
  if (s.source === 'tag' && s.tag) {
    const want = String(s.tag).trim().toLowerCase();
    list = list.filter((p) =>
      (Array.isArray(p.tags) ? p.tags : []).some((t) => String(t).trim().toLowerCase() === want),
    );
  }
  switch (s.sort) {
    case 'price_asc':
      list = [...list].sort((a, b) => effectivePrice(a) - effectivePrice(b));
      break;
    case 'price_desc':
      list = [...list].sort((a, b) => effectivePrice(b) - effectivePrice(a));
      break;
    default:
      list = [...list].sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
  }
  return list.slice(0, s.count || 8);
}

// ─── Section components ─────────────────────────────────────────────
function Boxed({ children, full }) {
  const theme = useTheme();
  return (
    <div className={cn(!full && 'mx-auto px-6')} style={full ? undefined : { maxWidth: theme.container }}>
      {children}
    </div>
  );
}

function HeroSection({ section, scheme, ctx }) {
  const theme = useTheme();
  const s = section.settings || {};
  const layout = s.layout || (s.align === 'left' ? 'left' : 'center');
  const blocks = section.blocks || [];
  const hasImage = !!s.image;

  const Copy = ({ align: al, onDark }) => (
    <div
      className={cn(
        'space-y-5',
        al === 'center' && 'mx-auto text-center',
        al === 'right' && 'ml-auto text-right',
      )}
      style={{ maxWidth: al === 'center' ? '48rem' : '36rem' }}
    >
      {blocks.map((b) => (
        <div key={b.id}>
          <InnerBlock
            block={b}
            section={section}
            scheme={onDark ? { ...scheme, muted: 'rgba(255,255,255,0.82)', text: '#fff' } : scheme}
            ctx={ctx}
            align={al}
          />
        </div>
      ))}
    </div>
  );

  // ── SPLIT / SPLIT-REV — copy beside a media panel ──
  if (layout === 'split' || layout === 'split-rev') {
    const media = (
      <div
        className="relative overflow-hidden min-h-[320px]"
        style={{
          borderRadius: theme.radius,
          background: hasImage ? `url(${s.image}) center/cover` : tint(scheme.text, 0.08),
        }}
      >
        {!hasImage && (
          <span className="absolute inset-0 grid place-items-center" style={{ color: scheme.muted }}>
            <I.image size={36} />
          </span>
        )}
      </div>
    );
    const copy = (
      <div className="flex flex-col justify-center">
        <Copy align="left" />
      </div>
    );
    return (
      <Boxed>
        <div
          className="grid md:grid-cols-2 gap-8 lg:gap-14 items-stretch"
          style={{ minHeight: Math.max((s.minH || 440) - 96, 300) }}
        >
          {layout === 'split-rev' ? (
            <>
              {media}
              {copy}
            </>
          ) : (
            <>
              {copy}
              {media}
            </>
          )}
        </div>
      </Boxed>
    );
  }

  // ── MINIMAL — quiet, type-only, generous whitespace ──
  if (layout === 'minimal') {
    return (
      <div
        className="px-6 flex flex-col items-center justify-center text-center"
        style={{ minHeight: s.minH || 380 }}
      >
        <Copy align="center" />
      </div>
    );
  }

  // ── CENTER / LEFT — full-bleed banner (optional image bg + overlay) ──
  const align = layout === 'left' ? 'left' : s.align || 'center';
  const justify =
    s.verticalAlign === 'top'
      ? 'justify-start'
      : s.verticalAlign === 'bottom'
        ? 'justify-end'
        : 'justify-center';
  return (
    <div
      className={cn('relative flex flex-col px-6 py-10 overflow-hidden', justify)}
      style={{
        minHeight: s.minH || 440,
        textAlign: align,
        backgroundImage: s.image
          ? `linear-gradient(rgba(0,0,0,${(s.overlay ?? 45) / 100}), rgba(0,0,0,${(s.overlay ?? 45) / 100})), url(${s.image})`
          : undefined,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        color: s.image ? '#ffffff' : undefined,
      }}
    >
      <div
        className={cn('max-w-3xl space-y-5', align === 'center' && 'mx-auto', align === 'right' && 'ml-auto')}
      >
        {(section.blocks || []).map((b) => (
          <div key={b.id}>
            <InnerBlock
              block={b}
              section={section}
              scheme={s.image ? { ...scheme, muted: 'rgba(255,255,255,0.82)', text: '#fff' } : scheme}
              ctx={ctx}
              align={align}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function SlideshowSection({ section, scheme, ctx }) {
  const theme = useTheme();
  const s = section.settings || {};
  const slides = blocksOf(section, ['slide']);
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    if (!s.autoplay || slides.length < 2 || ctx?.editable) return undefined;
    const t = setInterval(() => setIdx((i) => (i + 1) % slides.length), (s.interval || 5) * 1000);
    return () => clearInterval(t);
  }, [s.autoplay, s.interval, slides.length, ctx?.editable]);
  if (slides.length === 0) return <EmptyHint scheme={scheme} label="Add slides in the inspector" />;
  const slide = slides[idx % slides.length];
  const slideScheme = schemeOf(theme, slide.scheme || 's3');
  const shell = blockShellProps(ctx, section.id, slide);
  return (
    <div
      {...shell}
      className={cn(
        'relative flex flex-col items-center justify-center text-center px-6 overflow-hidden',
        shell.className,
      )}
      style={{
        minHeight: s.minH || 420,
        background: slideScheme.bg,
        color: slideScheme.text,
        backgroundImage: slide.image
          ? `linear-gradient(rgba(0,0,0,0.4), rgba(0,0,0,0.4)), url(${slide.image})`
          : undefined,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      {slide.heading ? (
        <h2 className="text-4xl font-bold tracking-tight" style={{ fontFamily: stack(theme.headingFont) }}>
          {slide.heading}
        </h2>
      ) : null}
      {slide.text ? (
        <p
          className="mt-3 text-base max-w-xl"
          style={{ color: slide.image ? 'rgba(255,255,255,0.85)' : slideScheme.muted }}
        >
          {slide.text}
        </p>
      ) : null}
      {slide.cta ? (
        <a
          href={ctx?.editable ? undefined : resolveHref(slide.href, ctx)}
          className="mt-6 inline-flex items-center h-11 px-6 text-sm font-semibold hover:opacity-90"
          style={buttonStyle(theme, slideScheme)}
        >
          {slide.cta}
        </a>
      ) : null}
      {slides.length > 1 && (
        <div className="absolute bottom-4 flex gap-1.5">
          {slides.map((_, i) => (
            <button
              key={i}
              onClick={(e) => {
                e.stopPropagation();
                setIdx(i);
              }}
              aria-label={`Slide ${i + 1}`}
              className="w-2 h-2 rounded-full transition-opacity"
              style={{ background: slideScheme.text, opacity: i === idx % slides.length ? 0.9 : 0.35 }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ImageBannerSection({ section, scheme, ctx }) {
  const s = section.settings || {};
  return (
    <HeroSection
      section={{
        ...section,
        settings: {
          align: s.align,
          verticalAlign: s.verticalAlign,
          minH: s.minH || 320,
          image: s.image,
          overlay: s.overlay ?? 35,
        },
      }}
      scheme={scheme}
      ctx={ctx}
    />
  );
}

function VideoSection({ section, scheme, ctx }) {
  const theme = useTheme();
  const s = section.settings || {};
  const embed = toEmbedUrl(s.url);
  const [w, h] = (s.aspect || '16/9').split('/').map(Number);
  return (
    <Boxed>
      <SectionHead heading={s.heading} align="center" scheme={scheme} section={section} ctx={ctx} />
      <div
        className="relative w-full overflow-hidden"
        style={{ aspectRatio: `${w}/${h}`, borderRadius: theme.radius, background: `${scheme.text}0d` }}
      >
        {embed ? (
          <iframe
            src={embed}
            title={s.heading || 'Video'}
            className="absolute inset-0 w-full h-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <span
            className="absolute inset-0 flex flex-col items-center justify-center gap-2"
            style={{ color: scheme.muted }}
          >
            <I.play size={28} />
            <span className="text-xs">Paste a YouTube or Vimeo URL in the inspector</span>
          </span>
        )}
      </div>
    </Boxed>
  );
}

function toEmbedUrl(url) {
  if (!url) return null;
  const yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{6,})/);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`;
  const vimeo = url.match(/vimeo\.com\/(\d+)/);
  if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}`;
  return null;
}

function GallerySection({ section, scheme, ctx }) {
  const s = section.settings || {};
  const images = blocksOf(section, ['image']);
  return (
    <Boxed>
      <SectionHead eyebrow={s.eyebrow} heading={s.heading} align={s.align} scheme={scheme} section={section} ctx={ctx} />
      <div className={`sf-grid sf-cols-${s.columns || 3}`}>
        {images.length === 0 ? (
          <EmptyHint scheme={scheme} label="Add images in the inspector" />
        ) : (
          images.map((b) => <InnerBlock key={b.id} block={b} section={section} scheme={scheme} ctx={ctx} />)
        )}
      </div>
    </Boxed>
  );
}

function ImageTextSection({ section, scheme, ctx }) {
  const theme = useTheme();
  const s = section.settings || {};
  return (
    <Boxed>
      <div className={cn('sf-split', s.imageSide === 'right' && 'sf-split-rev')}>
        <div
          className="aspect-[5/4] overflow-hidden"
          style={{ borderRadius: theme.radius, background: `${scheme.text}0a` }}
        >
          {s.image ? (
            <img src={s.image} alt="" className="w-full h-full object-cover" />
          ) : (
            <span className="w-full h-full flex items-center justify-center" style={{ color: scheme.muted }}>
              <I.image size={32} />
            </span>
          )}
        </div>
        <div className="space-y-4">
          {(section.blocks || []).map((b) => (
            <div key={b.id}>
              <InnerBlock block={b} section={section} scheme={scheme} ctx={ctx} />
            </div>
          ))}
        </div>
      </div>
    </Boxed>
  );
}

function CountdownSection({ section, scheme, ctx }) {
  const theme = useTheme();
  const s = section.settings || {};
  const target = useMemo(() => (s.deadline ? new Date(s.deadline).getTime() : null), [s.deadline]);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  // No deadline set: show a sample timer in the editor so the merchant can
  // style the section, but never a fake frozen countdown to real visitors.
  const showTimer = Boolean(target) || ctx?.editable;
  const remain = target ? Math.max(0, target - now) : 26 * 3600 * 1000 + 41 * 60000; // editor sample
  const d = Math.floor(remain / 86400000);
  const h = Math.floor((remain % 86400000) / 3600000);
  const m = Math.floor((remain % 3600000) / 60000);
  const sec = Math.floor((remain % 60000) / 1000);
  return (
    <Boxed>
      <div className="text-center">
        {s.heading ? (
          <h2 className="text-3xl font-bold tracking-tight" style={{ fontFamily: stack(theme.headingFont) }}>
            {s.heading}
          </h2>
        ) : null}
        {s.sublabel ? (
          <p className="mt-2 text-sm" style={{ color: scheme.muted }}>
            {s.sublabel}
          </p>
        ) : null}
        <div className={cn('flex items-center justify-center gap-3 mt-7', !showTimer && 'hidden')}>
          {[
            [d, 'days'],
            [h, 'hrs'],
            [m, 'min'],
            [sec, 'sec'],
          ].map(([v, label]) => (
            <div
              key={label}
              className="w-[72px] py-3"
              style={{ background: `${scheme.text}10`, borderRadius: theme.radius }}
            >
              <p className="text-2xl font-bold font-mono tabular-nums">{String(v).padStart(2, '0')}</p>
              <p className="text-[10px] uppercase tracking-wider mt-0.5" style={{ color: scheme.muted }}>
                {label}
              </p>
            </div>
          ))}
        </div>
        <div className="mt-7 space-x-3">
          {blocksOf(section, ['button']).map((b) => (
            <InnerBlock key={b.id} block={b} section={section} scheme={scheme} ctx={ctx} />
          ))}
        </div>
      </div>
    </Boxed>
  );
}

function MarqueeSection({ section, scheme }) {
  const s = section.settings || {};
  const text = s.text || '';
  const repeats = Array.from({ length: 8 });
  return (
    <div className="overflow-hidden whitespace-nowrap py-2.5" aria-label={text}>
      <div
        className="inline-block animate-[sf-marquee_linear_infinite]"
        style={{
          animationDuration: `${s.speed || 24}s`,
          animationName: 'sf-marquee',
          animationTimingFunction: 'linear',
          animationIterationCount: 'infinite',
        }}
      >
        {repeats.map((_, i) => (
          <span
            key={i}
            className="text-xs font-semibold tracking-[0.14em] uppercase mx-6"
            style={{ color: scheme.text }}
          >
            {text} <span style={{ color: scheme.muted }}>·</span>
          </span>
        ))}
      </div>
      <style>{`@keyframes sf-marquee { from { transform: translateX(0); } to { transform: translateX(-50%); } }`}</style>
    </div>
  );
}

function RichTextSection({ section, scheme, ctx }) {
  const theme = useTheme();
  if (isLX(theme)) return <LRichText section={section} scheme={scheme} ctx={ctx} />;
  const s = section.settings || {};
  const align = s.align || 'center';
  return (
    <Boxed>
      <div className={cn('max-w-3xl space-y-4', align === 'center' && 'mx-auto text-center')}>
        {(section.blocks || []).map((b) => (
          <div key={b.id}>
            <InnerBlock block={b} section={section} scheme={scheme} ctx={ctx} align={align} />
          </div>
        ))}
      </div>
    </Boxed>
  );
}

/**
 * Layout container (EPIC 13.5). Children live one level down, under
 * settings.cols[].blocks, so the page model stays a flat list of sections
 * and the renderer recurses exactly once.
 *
 * Column counts are per-breakpoint CSS variables consumed by .sf-columns
 * in storefront.css, which means the merchant's mobile choice is honoured
 * inside the editor's device frame too.
 */
function ColumnsSection({ section, scheme, ctx }) {
  const s = section.settings || {};
  const cols = Array.isArray(s.cols) ? s.cols : [];
  const valign = { top: 'start', middle: 'center', bottom: 'end' }[s.valign] || 'start';
  return (
    <Boxed>
      <SectionHead eyebrow={s.eyebrow} heading={s.heading} align={s.align} scheme={scheme} section={section} ctx={ctx} />
      <div
        className="sf-columns sf-alignable"
        style={{
          '--sf-col-d': s.columns || 3,
          '--sf-col-t': s.columnsTablet || 2,
          '--sf-col-m': s.columnsMobile || 1,
          gap: `${s.gap ?? 24}px`,
          alignItems: valign,
          textAlign: s.align === 'center' ? 'center' : undefined,
        }}
      >
        {cols.map((col, i) => (
          <div key={i} className="flex flex-col gap-4" data-column={i}>
            {(col.blocks || []).map((b) => (
              <InnerBlock
                key={b.id}
                block={b}
                section={section}
                scheme={scheme}
                ctx={ctx}
                align={s.align === 'center' ? 'center' : 'inherit'}
              />
            ))}
            {/* An empty column would collapse to nothing and become
                impossible to click, so the canvas keeps a drop target. */}
            {ctx?.editable && (col.blocks || []).length === 0 ? (
              <div
                className="rounded-lg border border-dashed py-8 text-center text-xs"
                style={{ borderColor: `${scheme.text}33`, color: scheme.muted }}
              >
                Empty column
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </Boxed>
  );
}

function MulticolumnSection({ section, scheme, ctx }) {
  const theme = useTheme();
  if (isLX(theme)) return <LMulticolumn section={section} scheme={scheme} ctx={ctx} />;
  const s = section.settings || {};
  return (
    <Boxed>
      <SectionHead eyebrow={s.eyebrow} heading={s.heading} align={s.align} scheme={scheme} section={section} ctx={ctx} />
      <div className={`sf-grid sf-cols-${s.columns || 3}`} style={{ gap: '2rem' }}>
        {blocksOf(section, ['icon_item']).map((b) => (
          <InnerBlock key={b.id} block={b} section={section} scheme={scheme} ctx={ctx} />
        ))}
      </div>
    </Boxed>
  );
}

function CollectionListSection({ section, scheme, ctx }) {
  const theme = useTheme();
  if (isLX(theme)) return <LCollectionList section={section} scheme={scheme} ctx={ctx} />;
  const s = section.settings || {};
  const all = Array.isArray(ctx?.categories) ? ctx.categories : [];
  const list = s.category_ids?.length
    ? s.category_ids.map((id) => all.find((c) => c.id === id)).filter(Boolean)
    : all.slice(0, 6);
  const dark = schemeOf(theme, 's3');
  // Bento: the first card spans 2×2 for an editorial layout (only when there
  // are enough cards to fill around it).
  const bento = s.layout !== 'uniform' && list.length >= 3;
  return (
    <Boxed>
      <SectionHead eyebrow={s.eyebrow} heading={s.heading} align={s.align} scheme={scheme} section={section} ctx={ctx} />
      <div className={cn('sf-grid', `sf-cols-${s.columns || 3}`, bento && 'sf-bento')}>
        {list.length === 0 ? (
          <EmptyHint scheme={scheme} label="Create categories to fill this section" />
        ) : (
          list.map((c, i) => (
            <a
              key={c.id}
              href={ctx?.editable ? undefined : `${ctx?.storeBase || ''}/category/${c.slug}`}
              className={cn(
                'group/col relative block overflow-hidden',
                bento && i === 0 ? 'sf-bento-lead aspect-square' : 'aspect-[4/3]',
              )}
              style={{ borderRadius: theme.radius, background: dark.bg, boxShadow: shadowCss(theme) }}
            >
              {c.image_url ? (
                <img
                  src={c.image_url}
                  alt={c.name}
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover/col:scale-[1.04]"
                />
              ) : null}
              <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-5 flex items-end justify-between gap-2">
                <h3
                  className={cn(
                    'font-bold tracking-tight text-white drop-shadow leading-none',
                    bento && i === 0 ? 'text-2xl' : 'text-lg',
                  )}
                  style={{ fontFamily: stack(theme.headingFont) }}
                >
                  {c.name}
                </h3>
                <span className="w-9 h-9 rounded-full bg-white text-slate-900 grid place-items-center shrink-0 translate-y-1 opacity-0 group-hover/col:translate-y-0 group-hover/col:opacity-100 transition-all">
                  <I.arrowRight size={16} />
                </span>
              </div>
            </a>
          ))
        )}
      </div>
    </Boxed>
  );
}

function ProductGridSection({ section, scheme, ctx }) {
  const theme = useTheme();
  if (isLX(theme)) return <LProductGrid section={section} scheme={scheme} ctx={ctx} />;
  const s = section.settings || {};
  const list = pickGridProducts(ctx, s);
  // A "View all" link to the chosen category (or the store) — a small
  // production touch that turns a grid into a real merchandising block.
  const viewAllHref = (() => {
    if (ctx?.editable || !ctx?.storeBase) return null;
    if (s.source === 'category' && s.category_id) {
      const cat = (ctx.categories || []).find((c) => c.id === s.category_id);
      if (cat) return `${ctx.storeBase}/category/${cat.slug}`;
    }
    return null;
  })();
  const action = viewAllHref ? (
    <a
      href={viewAllHref}
      className="inline-flex items-center gap-1.5 text-sm font-medium hover:opacity-70"
      style={{ color: scheme.text }}
    >
      View all <I.arrowRight size={15} />
    </a>
  ) : null;
  return (
    <Boxed>
      <SectionHead eyebrow={s.eyebrow} heading={s.heading} align={s.align} scheme={scheme} action={action} section={section} ctx={ctx} />
      {/* A live-bound grid can legitimately match nothing (a tag nobody
          carries yet, an emptied category). Visitors get the merchant's
          fallback copy; the editor keeps showing placeholders so the
          section doesn't look broken while it is being configured. */}
      {list.length === 0 && !ctx?.editable && s.emptyText ? (
        <p className="sf-alignable text-sm" style={{ color: scheme.muted }}>
          {s.emptyText}
        </p>
      ) : (
        <div className={`sf-grid sf-cols-${s.columns || 4}`} style={{ rowGap: '2.5rem' }}>
          {list.length === 0
            ? Array.from({ length: s.columns || 4 }).map((_, i) => (
                <ProductPlaceholder key={i} scheme={scheme} />
              ))
            : list.map((p) => <ProductCard key={p.id} product={p} scheme={scheme} ctx={ctx} />)}
        </div>
      )}
    </Boxed>
  );
}

function ProductPlaceholder({ scheme }) {
  const theme = useTheme();
  return (
    <div className="opacity-60">
      <div
        className="aspect-square flex items-center justify-center"
        style={{ borderRadius: theme.radius, background: `${scheme.text}0a`, color: scheme.muted }}
      >
        <I.image size={24} />
      </div>
      <p className="text-sm font-semibold mt-2.5">Product name</p>
      <p className="text-xs font-mono" style={{ color: scheme.muted }}>
        $0.00
      </p>
    </div>
  );
}

function FeaturedProductSection({ section, scheme, ctx }) {
  const theme = useTheme();
  const s = section.settings || {};
  const product = (ctx?.products || []).find((p) => p.id === s.product_id);
  if (!product) {
    return (
      <Boxed>
        <EmptyHint scheme={scheme} label="Pick a product to feature in the inspector" />
      </Boxed>
    );
  }
  const onSale =
    product.sale_price != null &&
    Number(product.sale_price) > 0 &&
    Number(product.sale_price) < Number(product.price);
  const href = ctx?.editable ? undefined : `${ctx?.storeBase || ''}/product/${product.id}`;
  const img = product.image_url || product.images?.[0];
  const media = (
    <div
      className={cn(s.layout === 'stacked' ? 'aspect-[16/9]' : 'aspect-square', 'overflow-hidden')}
      style={{ borderRadius: theme.radius, background: `${scheme.text}0a`, boxShadow: shadowCss(theme) }}
    >
      {img ? (
        <img src={img} alt={product.name} className="w-full h-full object-cover" />
      ) : (
        <span className="w-full h-full flex items-center justify-center" style={{ color: scheme.muted }}>
          <I.image size={36} />
        </span>
      )}
    </div>
  );
  const info = (
    <div className={cn(s.layout === 'stacked' && 'text-center')}>
      <p className="text-[11px] font-mono uppercase tracking-[0.2em]" style={{ color: scheme.muted }}>
        Featured
      </p>
      <h2 className="text-3xl font-bold tracking-tight mt-2" style={{ fontFamily: stack(theme.headingFont) }}>
        {product.name}
      </h2>
      <p className="text-2xl font-mono mt-2">
        ${effectivePrice(product).toFixed(2)}
        {onSale && (
          <span className="ml-2 text-base line-through" style={{ color: scheme.muted }}>
            ${Number(product.price || 0).toFixed(2)}
          </span>
        )}
      </p>
      {product.description ? (
        <p
          className="text-base leading-relaxed mt-4 whitespace-pre-wrap line-clamp-4"
          style={{ color: scheme.muted }}
        >
          {product.description}
        </p>
      ) : null}
      <a
        href={href}
        className="inline-flex items-center gap-1.5 mt-6 h-11 px-6 text-sm font-semibold hover:opacity-90"
        style={buttonStyle(theme, scheme)}
      >
        View product <I.arrowRight size={14} />
      </a>
    </div>
  );
  return (
    <Boxed>
      {s.layout === 'stacked' ? (
        <div className="max-w-3xl mx-auto space-y-6">
          {media}
          {info}
        </div>
      ) : (
        <div className="sf-split">
          {media}
          {info}
        </div>
      )}
    </Boxed>
  );
}

function HotspotImageSection({ section, scheme, ctx }) {
  const theme = useTheme();
  const s = section.settings || {};
  const products = ctx?.products || [];
  return (
    <Boxed>
      <div
        className="relative aspect-[16/9] overflow-hidden"
        style={{ borderRadius: theme.radius, background: `${scheme.text}0a` }}
      >
        {s.image ? (
          <img src={s.image} alt="" className="w-full h-full object-cover" />
        ) : (
          <span className="w-full h-full flex items-center justify-center" style={{ color: scheme.muted }}>
            <I.image size={36} />
          </span>
        )}
        {(s.hotspots || []).map((hsp, i) => {
          const product = products.find((p) => p.id === hsp.product_id);
          const href =
            ctx?.editable || !product ? undefined : `${ctx?.storeBase || ''}/product/${product.id}`;
          return (
            <a
              key={i}
              href={href}
              title={product?.name || 'Product'}
              className="absolute -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white shadow-lg border-2 border-black/80 flex items-center justify-center text-black hover:scale-110 transition-transform"
              style={{ left: `${hsp.x}%`, top: `${hsp.y}%` }}
            >
              <I.plus size={14} />
            </a>
          );
        })}
      </div>
    </Boxed>
  );
}

function TestimonialsSection({ section, scheme, ctx }) {
  const theme = useTheme();
  if (isLX(theme)) return <LTestimonials section={section} scheme={scheme} ctx={ctx} />;
  const s = section.settings || {};
  const quotes = blocksOf(section, ['quote']);
  return (
    <Boxed>
      <SectionHead eyebrow={s.eyebrow} heading={s.heading} align={s.align} scheme={scheme} section={section} ctx={ctx} />
      <div className="sf-grid sf-cols-3 items-stretch">
        {quotes.map((b) => (
          <InnerBlock key={b.id} block={b} section={section} scheme={scheme} ctx={ctx} />
        ))}
      </div>
    </Boxed>
  );
}

function LogoListSection({ section, scheme, ctx }) {
  const s = section.settings || {};
  return (
    <Boxed>
      {s.heading ? (
        <p
          className="text-[11px] font-semibold uppercase tracking-[0.18em] text-center mb-6"
          style={{ color: scheme.muted }}
        >
          {s.heading}
        </p>
      ) : null}
      <div className="flex items-center justify-center gap-10 flex-wrap">
        {blocksOf(section, ['logo']).map((b) => (
          <InnerBlock key={b.id} block={b} section={section} scheme={scheme} ctx={ctx} />
        ))}
      </div>
    </Boxed>
  );
}

function NewsletterSection({ section, scheme, ctx }) {
  const theme = useTheme();
  return isLX(theme) ? (
    <LNewsletter section={section} scheme={scheme} ctx={ctx} />
  ) : (
    <NewsletterClassic section={section} scheme={scheme} ctx={ctx} />
  );
}

function NewsletterClassic({ section, scheme, ctx }) {
  const theme = useTheme();
  const s = section.settings || {};
  const [email, setEmail] = useState('');
  const [state, setState] = useState('idle'); // idle | busy | done | error
  const submit = async (e) => {
    e.preventDefault();
    if (ctx?.editable || !email || state === 'busy') return;
    setState('busy');
    try {
      await ctx?.onNewsletter?.(email);
      setState('done');
    } catch {
      setState('error');
    }
  };
  return (
    <Boxed>
      <div className="max-w-xl mx-auto text-center">
        {s.eyebrow ? (
          <Eyebrow scheme={scheme} className="mb-3">
            {s.eyebrow}
          </Eyebrow>
        ) : null}
        <h2
          className="text-3xl sm:text-4xl font-bold leading-tight"
          style={{ fontFamily: stack(theme.headingFont), letterSpacing: '-0.02em' }}
        >
          {s.heading}
        </h2>
        {s.text ? (
          <p className="mt-3 text-[15px]" style={{ color: scheme.muted }}>
            {s.text}
          </p>
        ) : null}
        {state === 'done' ? (
          <p className="mt-7 text-[15px] font-medium inline-flex items-center gap-1.5">
            <I.checkCircle size={16} /> You&rsquo;re on the list — welcome!
          </p>
        ) : (
          <form onSubmit={submit} className="mt-7 flex flex-col sm:flex-row gap-2.5 max-w-md mx-auto">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              aria-label="Email address"
              className="flex-1 h-[52px] px-5 text-[15px] outline-none rounded-full"
              style={{
                background: `${scheme.text}0d`,
                color: scheme.text,
                border: `1px solid ${scheme.text}22`,
              }}
            />
            <button
              type="submit"
              disabled={state === 'busy'}
              className="h-[52px] px-7 text-[15px] font-semibold hover:opacity-90 disabled:opacity-60 rounded-full shrink-0"
              style={{ ...buttonStyle(theme, scheme), borderRadius: 999 }}
            >
              {state === 'busy' ? '…' : s.cta || 'Subscribe'}
            </button>
          </form>
        )}
        {state === 'error' && (
          <p className="mt-2 text-xs" style={{ color: scheme.muted }}>
            Something went wrong — please try again.
          </p>
        )}
      </div>
    </Boxed>
  );
}

function FaqSection({ section, scheme, ctx }) {
  const s = section.settings || {};
  const items = blocksOf(section, ['faq_item']);
  const [open, setOpen] = useState(0);
  return (
    <Boxed>
      <div className="max-w-3xl mx-auto">
        <SectionHead eyebrow={s.eyebrow} heading={s.heading} align={s.align} scheme={scheme} section={section} ctx={ctx} />
        <div className="divide-y border-y" style={{ borderColor: `${scheme.text}1a` }}>
          {items.map((b, i) => {
            const isOpen = open === i;
            const shell = blockShellProps(ctx, section.id, b);
            return (
              <div
                key={b.id}
                {...shell}
                className={shell.className}
                style={{ borderColor: `${scheme.text}1a` }}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpen(isOpen ? -1 : i);
                  }}
                  className="w-full flex items-center justify-between gap-4 py-4 text-left text-base font-semibold"
                >
                  <span className="flex-1">{b.q}</span>
                  <span
                    className={cn(
                      'w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-transform',
                      isOpen && 'rotate-180',
                    )}
                    style={{ background: `${scheme.text}10`, color: scheme.text }}
                  >
                    <I.chevDown size={13} />
                  </span>
                </button>
                {isOpen && b.a ? (
                  <p
                    className="text-sm leading-relaxed whitespace-pre-wrap pb-4 -mt-1 pr-10"
                    style={{ color: scheme.muted }}
                  >
                    {b.a}
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </Boxed>
  );
}

function ContactFormSection({ section, scheme, ctx }) {
  const theme = useTheme();
  const s = section.settings || {};
  const fields = blocksOf(section, ['field_text', 'field_select', 'field_area']);
  const buttons = blocksOf(section, ['button']);
  const [values, setValues] = useState({});
  const [state, setState] = useState('idle');
  const inputStyle = {
    borderRadius: theme.button.radius,
    background: `${scheme.text}0a`,
    color: scheme.text,
    border: `1px solid ${scheme.text}22`,
  };
  const submit = async (e) => {
    e.preventDefault();
    if (ctx?.editable || state === 'busy') return;
    setState('busy');
    try {
      await ctx?.onContact?.(values, s);
      setState('done');
    } catch {
      setState('error');
    }
  };
  return (
    <Boxed>
      <div className="max-w-xl mx-auto">
        <SectionHead heading={s.heading} align="center" scheme={scheme} section={section} ctx={ctx} />
        {state === 'done' ? (
          <p className="text-sm font-medium text-center inline-flex items-center gap-1.5 w-full justify-center">
            <I.checkCircle size={15} /> Thanks — we&rsquo;ll get back to you shortly.
          </p>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            {fields.map((b, fieldIdx) => {
              const shell = blockShellProps(ctx, section.id, b);
              // Key by label + index so unlabelled or duplicate-label fields
              // can't overwrite each other (and never produce an empty key,
              // which the submit schema rejects).
              const fieldKey = `${b.label || 'Field'}${fields.filter((x) => x.label === b.label).length > 1 ? ` ${fieldIdx + 1}` : ''}`;
              const set = (v) => setValues((cur) => ({ ...cur, [fieldKey]: v }));
              return (
                <div key={b.id} {...shell} className={shell.className}>
                  <label className="block text-xs font-medium mb-1.5">
                    {b.label}
                    {b.required ? ' *' : ''}
                  </label>
                  {b.type === 'field_text' && (
                    <input
                      required={b.required}
                      placeholder={b.ph}
                      onChange={(e) => set(e.target.value)}
                      className="w-full h-11 px-3.5 text-sm outline-none"
                      style={inputStyle}
                    />
                  )}
                  {b.type === 'field_area' && (
                    <textarea
                      required={b.required}
                      placeholder={b.ph}
                      rows={4}
                      onChange={(e) => set(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm outline-none"
                      style={inputStyle}
                    />
                  )}
                  {b.type === 'field_select' && (
                    <select
                      required={b.required}
                      onChange={(e) => set(e.target.value)}
                      className="w-full h-11 px-3 text-sm outline-none"
                      style={inputStyle}
                    >
                      <option value="">— Choose —</option>
                      {String(b.options || '')
                        .split('\n')
                        .filter(Boolean)
                        .map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                    </select>
                  )}
                </div>
              );
            })}
            <div className="pt-1">
              {buttons.length ? (
                buttons.map((b) => {
                  const shell = blockShellProps(ctx, section.id, b);
                  return (
                    <button
                      key={b.id}
                      {...shell}
                      type="submit"
                      disabled={state === 'busy'}
                      className={cn(
                        'inline-flex items-center justify-center h-11 px-6 text-sm font-semibold hover:opacity-90 disabled:opacity-60',
                        shell.className,
                      )}
                      style={buttonStyle(theme, scheme)}
                    >
                      {state === 'busy' ? 'Sending…' : b.text}
                    </button>
                  );
                })
              ) : (
                <button
                  type="submit"
                  className="h-11 px-6 text-sm font-semibold"
                  style={buttonStyle(theme, scheme)}
                >
                  Send
                </button>
              )}
            </div>
            {state === 'error' && (
              <p className="text-xs" style={{ color: scheme.muted }}>
                Couldn&rsquo;t send right now — please try again.
              </p>
            )}
          </form>
        )}
      </div>
    </Boxed>
  );
}

function EmptyHint({ scheme, label }) {
  return (
    <div
      className="col-span-full border border-dashed rounded-md p-10 text-center text-sm"
      style={{ borderColor: `${scheme.text}25`, color: scheme.muted }}
    >
      {label}
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════════
 *  Theme layout archetypes
 *  Each theme carries a `layoutStyle` (editorial · bold · minimal · soft)
 *  that changes the STRUCTURE — not just the colours — of the repeating
 *  content sections, so themes read as genuinely different storefronts.
 *  'classic' (the default) keeps the original single-layout rendering above.
 * ════════════════════════════════════════════════════════════════════════ */
const LX_STYLES = ['editorial', 'bold', 'minimal', 'soft'];
const isLX = (theme) => LX_STYLES.includes(theme?.layoutStyle);
const money = (n) => `$${(Number(n) || 0).toFixed(2)}`;
const catNameOf = (ctx, p) => (ctx?.categories || []).find((c) => c.id === p.category_id)?.name || '';
const productHref = (ctx, p) => (ctx?.editable ? undefined : `${ctx?.storeBase || ''}/product/${p.id}`);
const imgOf = (p) => p?.image_url || p?.images?.[0];
const onSaleOf = (p) =>
  p?.sale_price != null && Number(p.sale_price) > 0 && Number(p.sale_price) < Number(p.price);

function viewAllAction(ctx, s) {
  if (ctx?.editable || !ctx?.storeBase) return null;
  if (s.source === 'category' && s.category_id) {
    const cat = (ctx.categories || []).find((c) => c.id === s.category_id);
    if (cat) return `${ctx.storeBase}/category/${cat.slug}`;
  }
  return `${ctx.storeBase}/category`;
}

function LThumb({ p, scheme, radius, className = '' }) {
  const img = imgOf(p);
  return (
    <div
      className={cn('relative overflow-hidden', className)}
      style={{ borderRadius: radius, background: tint(scheme.text, 0.05) }}
    >
      {img ? (
        <img
          src={img}
          alt={p?.name || ''}
          loading="lazy"
          className="w-full h-full object-cover transition-transform duration-500 group-hover/pg:scale-[1.04]"
        />
      ) : (
        <span className="w-full h-full grid place-items-center aspect-square" style={{ color: scheme.muted }}>
          <I.image size={26} />
        </span>
      )}
    </div>
  );
}

// ── Archetype-aware section heading ─────────────────────────────────────
function LHead({ section, scheme, idx, viewAllHref, defaultEyebrow }) {
  const theme = useTheme();
  const s = section.settings || {};
  const style = theme.layoutStyle;
  const accent = scheme.btnBg;
  const eyebrow = s.eyebrow != null && s.eyebrow !== '' ? s.eyebrow : defaultEyebrow;
  const heading = s.heading;
  const sub = s.sub;
  const hfont = stack(theme.headingFont);
  const Head = ({ size, weight = 700, ls = '-0.025em' }) =>
    heading ? (
      <h2
        className="font-bold tracking-tight"
        style={{
          fontFamily: hfont,
          color: scheme.text,
          fontSize: size,
          lineHeight: 1.05,
          fontWeight: weight,
          letterSpacing: ls,
        }}
      >
        {heading}
      </h2>
    ) : null;
  const Sub = sub ? (
    <p className="mt-2 leading-relaxed" style={{ color: scheme.muted, fontSize: 15, maxWidth: 540 }}>
      {sub}
    </p>
  ) : null;
  const link = viewAllHref;

  if (style === 'editorial') {
    return (
      <div className="mb-9 pb-4" style={{ borderBottom: `1px solid ${tint(scheme.text, 0.16)}` }}>
        <div className="flex items-end justify-between gap-6">
          <div className="min-w-0">
            <div className="flex items-baseline gap-3">
              {idx != null && (
                <span className="text-[12px] font-mono tabular-nums shrink-0" style={{ color: accent }}>
                  {String(idx).padStart(2, '0')}
                </span>
              )}
              {eyebrow && (
                <p
                  className="text-[11px] font-mono uppercase tracking-[0.22em]"
                  style={{ color: scheme.muted }}
                >
                  {eyebrow}
                </p>
              )}
            </div>
            <div style={{ marginTop: 6 }}>
              <Head size={38} />
            </div>
            {Sub}
          </div>
          {link && (
            <a
              href={link}
              className="hidden sm:inline-flex items-center gap-1.5 text-sm font-medium shrink-0 pb-1.5"
              style={{ color: scheme.text }}
            >
              <span className="border-b" style={{ borderColor: scheme.text }}>
                View all
              </span>
              <I.arrowRight size={14} />
            </a>
          )}
        </div>
      </div>
    );
  }

  if (style === 'bold') {
    return (
      <div className="mb-8 flex items-end justify-between gap-6 flex-wrap">
        <div className="min-w-0">
          {eyebrow && (
            <span
              className="inline-block text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full mb-3"
              style={{ background: tint(accent, 0.14), color: accent }}
            >
              {eyebrow}
            </span>
          )}
          <Head size={34} />
          {Sub}
        </div>
        {link && (
          <a
            href={link}
            className="inline-flex items-center gap-1.5 h-10 px-4 text-sm font-semibold rounded-full shrink-0"
            style={{ border: `1.5px solid ${tint(scheme.text, 0.2)}`, color: scheme.text }}
          >
            View all <I.arrowRight size={14} />
          </a>
        )}
      </div>
    );
  }

  if (style === 'minimal') {
    return (
      <div className="mb-10 text-center">
        {eyebrow && (
          <p
            className="text-[10px] font-mono uppercase tracking-[0.3em] mb-3"
            style={{ color: scheme.muted }}
          >
            {eyebrow}
          </p>
        )}
        <Head size={26} weight={500} ls="-0.01em" />
        {Sub && <div className="flex justify-center">{Sub}</div>}
        <div className="w-10 h-px mx-auto mt-5" style={{ background: tint(scheme.text, 0.3) }} />
      </div>
    );
  }

  // soft
  return (
    <div className="mb-9 text-center">
      {eyebrow && (
        <span
          className="inline-block text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full mb-3"
          style={{ background: tint(accent, 0.16), color: accent }}
        >
          {eyebrow}
        </span>
      )}
      <Head size={32} />
      {Sub && <div className="flex justify-center">{Sub}</div>}
    </div>
  );
}

// ── Product grid archetypes ─────────────────────────────────────────────
function LProductGrid({ section, scheme, ctx }) {
  const theme = useTheme();
  const s = section.settings || {};
  const style = theme.layoutStyle;
  const accent = scheme.btnBg;
  const list = pickGridProducts(ctx, s);
  const viewAll = viewAllAction(ctx, s);
  if (list.length === 0) {
    return (
      <Boxed>
        <LHead
          section={section}
          scheme={scheme}
          idx={style === 'editorial' ? 1 : undefined}
          defaultEyebrow="Shop"
        />
        <div className={`sf-grid sf-cols-${s.columns || 4}`} style={{ rowGap: '2.5rem' }}>
          {Array.from({ length: s.columns || 4 }).map((_, i) => (
            <ProductPlaceholder key={i} scheme={scheme} />
          ))}
        </div>
      </Boxed>
    );
  }

  if (style === 'editorial') {
    return (
      <Boxed>
        <LHead section={section} scheme={scheme} idx={1} viewAllHref={viewAll} defaultEyebrow="The edit" />
        <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-10">
          {list.map((p) => (
            <a key={p.id} href={productHref(ctx, p)} className="group/pg block">
              <LThumb
                p={p}
                scheme={scheme}
                theme={theme}
                radius={theme.radius ?? 0}
                className="aspect-[4/5]"
              />
              <div
                className="flex items-baseline justify-between gap-3 mt-3.5 pt-3"
                style={{ borderTop: `1px solid ${tint(scheme.text, 0.14)}` }}
              >
                <div className="min-w-0">
                  {catNameOf(ctx, p) && (
                    <p
                      className="text-[10px] font-mono uppercase tracking-[0.16em] mb-1 truncate"
                      style={{ color: scheme.muted }}
                    >
                      {catNameOf(ctx, p)}
                    </p>
                  )}
                  <p
                    className="text-[15px] font-semibold tracking-tight truncate"
                    style={{ fontFamily: stack(theme.headingFont), color: scheme.text }}
                  >
                    {p.name}
                  </p>
                </div>
                <p className="text-[15px] font-semibold tabular-nums shrink-0" style={{ color: scheme.text }}>
                  {money(effectivePrice(p))}
                </p>
              </div>
            </a>
          ))}
        </div>
      </Boxed>
    );
  }

  if (style === 'bold') {
    return (
      <Boxed>
        <LHead section={section} scheme={scheme} viewAllHref={viewAll} defaultEyebrow="Shop now" />
        <div className="sf-grid sf-cols-4" style={{ gap: '1rem' }}>
          {list.map((p) => {
            const sale = onSaleOf(p);
            const pct = sale ? Math.round((1 - Number(p.sale_price) / Number(p.price)) * 100) : 0;
            return (
              <a
                key={p.id}
                href={productHref(ctx, p)}
                className="group/pg flex flex-col overflow-hidden"
                style={{
                  background: scheme.bg,
                  border: `1px solid ${tint(scheme.text, 0.1)}`,
                  borderRadius: Math.max(theme.radius ?? 12, 10),
                  boxShadow: shadowCss(theme),
                }}
              >
                <div className="relative">
                  <LThumb p={p} scheme={scheme} theme={theme} radius={0} className="aspect-square" />
                  {sale && (
                    <span
                      className="absolute top-2.5 left-2.5 text-[10px] font-bold px-2 py-1 rounded-md"
                      style={{ background: accent, color: scheme.btnText }}
                    >
                      −{pct}%
                    </span>
                  )}
                </div>
                <div className="p-3.5 flex flex-col flex-1">
                  <p
                    className="text-[14px] font-semibold tracking-tight leading-snug line-clamp-2"
                    style={{ color: scheme.text }}
                  >
                    {p.name}
                  </p>
                  <div className="flex items-center gap-1.5 mt-1.5">
                    <Stars size={12} />
                  </div>
                  <div className="flex items-baseline gap-2 mt-2">
                    <span className="text-[15px] font-bold tabular-nums" style={{ color: scheme.text }}>
                      {money(effectivePrice(p))}
                    </span>
                    {sale && (
                      <del className="text-xs tabular-nums" style={{ color: scheme.muted }}>
                        {money(p.price)}
                      </del>
                    )}
                  </div>
                  <span
                    className="mt-3 h-9 w-full inline-flex items-center justify-center gap-1.5 text-[13px] font-semibold"
                    style={{ ...buttonStyle(theme, scheme), borderRadius: theme.button.radius || 8 }}
                  >
                    <I.cart size={13} /> Add to cart
                  </span>
                </div>
              </a>
            );
          })}
        </div>
      </Boxed>
    );
  }

  if (style === 'minimal') {
    const n = list.length === 3 ? 3 : 4;
    const line = tint(scheme.text, 0.14);
    return (
      <Boxed>
        <LHead section={section} scheme={scheme} defaultEyebrow="Catalogue" />
        <div
          className="grid"
          style={{
            gridTemplateColumns: `repeat(${n}, minmax(0,1fr))`,
            borderTop: `1px solid ${line}`,
            borderLeft: `1px solid ${line}`,
          }}
        >
          {list.map((p) => (
            <a
              key={p.id}
              href={productHref(ctx, p)}
              className="group/pg p-5 block"
              style={{ borderRight: `1px solid ${line}`, borderBottom: `1px solid ${line}` }}
            >
              <LThumb p={p} scheme={scheme} theme={theme} radius={0} className="aspect-square mb-4" />
              <p className="text-[13px] font-medium tracking-tight truncate" style={{ color: scheme.text }}>
                {p.name}
              </p>
              <div className="flex items-center justify-between mt-1.5">
                <span
                  className="text-[10px] font-mono uppercase tracking-[0.14em] truncate"
                  style={{ color: scheme.muted }}
                >
                  {catNameOf(ctx, p) || '—'}
                </span>
                <span className="text-[13px] tabular-nums shrink-0" style={{ color: scheme.text }}>
                  {money(effectivePrice(p))}
                </span>
              </div>
            </a>
          ))}
        </div>
        {viewAll && (
          <div className="text-center mt-9">
            <a
              href={viewAll}
              className="text-[11px] font-mono uppercase tracking-[0.2em] border-b pb-0.5"
              style={{ color: scheme.text, borderColor: scheme.text }}
            >
              View all products
            </a>
          </div>
        )}
      </Boxed>
    );
  }

  // soft
  return (
    <Boxed>
      <LHead section={section} scheme={scheme} defaultEyebrow="Crowd favourites" />
      <div className="sf-grid sf-cols-4" style={{ gap: '1.25rem' }}>
        {list.map((p) => (
          <a
            key={p.id}
            href={productHref(ctx, p)}
            className="group/pg flex flex-col overflow-hidden transition-transform hover:-translate-y-1"
            style={{
              background: scheme.bg,
              borderRadius: Math.max(theme.radius ?? 18, 16),
              boxShadow: shadowCss(theme.shadow === 'none' ? { shadow: 'md' } : theme),
            }}
          >
            <div className="relative">
              <LThumb p={p} scheme={scheme} theme={theme} radius={0} className="aspect-square" />
              <span
                className="absolute bottom-3 left-3 inline-flex items-center text-[13px] font-bold px-2.5 py-1 rounded-full"
                style={{ background: accent, color: scheme.btnText }}
              >
                {money(effectivePrice(p))}
              </span>
            </div>
            <div className="p-4 flex flex-col flex-1 text-center">
              <p
                className="text-[14px] font-semibold tracking-tight leading-snug"
                style={{ color: scheme.text }}
              >
                {p.name}
              </p>
              <div className="flex justify-center my-1.5">
                <Stars size={12} />
              </div>
              <span
                className="mt-2 h-9 w-full inline-flex items-center justify-center gap-1.5 text-[13px] font-semibold rounded-full"
                style={{ ...buttonStyle(theme, scheme), borderRadius: 999 }}
              >
                Add to bag
              </span>
            </div>
          </a>
        ))}
      </div>
    </Boxed>
  );
}

// ── Testimonials archetypes ─────────────────────────────────────────────
function LTestimonials({ section, scheme }) {
  const theme = useTheme();
  const style = theme.layoutStyle;
  const accent = scheme.btnBg;
  const list = blocksOf(section, ['quote']);
  if (list.length === 0) {
    return (
      <Boxed>
        <LHead section={section} scheme={scheme} defaultEyebrow="Reviews" />
      </Boxed>
    );
  }
  const hfont = stack(theme.headingFont);
  const Person = ({ q, muted }) => (
    <span>
      <span className="font-semibold" style={{ color: scheme.text }}>
        {q.name}
      </span>
      {q.role ? <span style={{ color: muted || scheme.muted }}> · {q.role}</span> : null}
    </span>
  );

  if (style === 'editorial') {
    const [lead, ...rest] = list;
    return (
      <Boxed>
        <LHead section={section} scheme={scheme} idx={2} defaultEyebrow="In their words" />
        <div className="grid md:grid-cols-[1.3fr_1fr] gap-10 lg:gap-16 items-start">
          <figure>
            <span className="block text-5xl leading-none mb-3" style={{ fontFamily: hfont, color: accent }}>
              &ldquo;
            </span>
            <p
              className="text-[24px] leading-[1.4] font-medium"
              style={{ fontFamily: hfont, color: scheme.text, letterSpacing: '-0.01em' }}
            >
              {lead.text}
            </p>
            <figcaption className="mt-5 text-sm">
              <Person q={lead} />
            </figcaption>
          </figure>
          <div className="flex flex-col gap-6">
            {rest.slice(0, 3).map((q, i) => (
              <figure key={i} className="pt-6" style={{ borderTop: `1px solid ${tint(scheme.text, 0.16)}` }}>
                <div className="mb-2">
                  <Stars size={12} />
                </div>
                <p className="text-[15px] leading-relaxed" style={{ color: scheme.text }}>
                  {q.text}
                </p>
                <figcaption className="mt-3 text-[13px]">
                  <Person q={q} />
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </Boxed>
    );
  }

  if (style === 'bold') {
    return (
      <Boxed>
        <LHead section={section} scheme={scheme} defaultEyebrow="★ 4.9 / 5 average" />
        <div className="sf-grid sf-cols-3" style={{ gap: '1.25rem' }}>
          {list.slice(0, 3).map((q, i) => (
            <figure
              key={i}
              className="flex flex-col rounded-2xl p-6"
              style={{ background: tint(scheme.text, 0.04), border: `1px solid ${tint(scheme.text, 0.08)}` }}
            >
              <div className="mb-3">
                <Stars size={15} />
              </div>
              <p className="text-[15px] leading-relaxed flex-1" style={{ color: scheme.text }}>
                {q.text}
              </p>
              <figcaption className="flex items-center gap-3 mt-5">
                <span
                  className="w-10 h-10 rounded-full flex items-center justify-center text-[13px] font-bold shrink-0"
                  style={{ background: accent, color: scheme.btnText }}
                >
                  {(q.name || '?').trim()[0]?.toUpperCase()}
                </span>
                <span>
                  <span className="block text-[13px] font-semibold" style={{ color: scheme.text }}>
                    {q.name}
                  </span>
                  {q.role ? (
                    <span className="block text-[12px]" style={{ color: scheme.muted }}>
                      {q.role}
                    </span>
                  ) : null}
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      </Boxed>
    );
  }

  if (style === 'minimal') {
    const q = list[0];
    return (
      <Boxed>
        <div className="max-w-2xl mx-auto text-center">
          <div className="flex justify-center mb-5">
            <Stars size={13} />
          </div>
          <p
            className="text-[20px] leading-[1.5] font-light"
            style={{ color: scheme.text, letterSpacing: '-0.01em' }}
          >
            {q.text}
          </p>
          <p
            className="mt-6 text-[11px] font-mono uppercase tracking-[0.2em]"
            style={{ color: scheme.muted }}
          >
            {q.name}
            {q.role ? ` — ${q.role}` : ''}
          </p>
        </div>
      </Boxed>
    );
  }

  // soft
  return (
    <Boxed>
      <LHead section={section} scheme={scheme} defaultEyebrow="Happy customers" />
      <div className="sf-grid sf-cols-3" style={{ gap: '1.25rem' }}>
        {list.slice(0, 3).map((q, i) => (
          <figure
            key={i}
            className="relative rounded-3xl p-6 pt-9 text-center"
            style={{ background: tint(accent, 0.08) }}
          >
            <span
              className="absolute top-3 left-6 text-5xl leading-none"
              style={{ fontFamily: hfont, color: tint(accent, 0.4) }}
            >
              &ldquo;
            </span>
            <p className="text-[15px] leading-relaxed" style={{ color: scheme.text }}>
              {q.text}
            </p>
            <div className="flex justify-center my-3">
              <Stars size={13} />
            </div>
            <figcaption className="text-[13px] font-semibold" style={{ color: scheme.text }}>
              {q.name}
            </figcaption>
          </figure>
        ))}
      </div>
    </Boxed>
  );
}

// ── Rich text archetypes ────────────────────────────────────────────────
function LRichText({ section, scheme, ctx }) {
  const theme = useTheme();
  const style = theme.layoutStyle;
  const blocks = section.blocks || [];
  const renderAll = () =>
    blocks.map((b) => (
      <InnerBlock
        key={b.id}
        block={b}
        section={section}
        scheme={scheme}
        ctx={ctx}
        align={style === 'editorial' || style === 'minimal' ? 'left' : 'center'}
      />
    ));

  if (style === 'editorial') {
    const head = blocks.find((b) => b.type === 'heading');
    const rest = blocks.filter((b) => b.type !== 'heading');
    return (
      <Boxed>
        <div className="grid md:grid-cols-[0.9fr_1.1fr] gap-10 lg:gap-16 items-start">
          <div>
            <span
              className="block text-[11px] font-mono uppercase tracking-[0.22em] mb-4"
              style={{ color: scheme.muted }}
            >
              Our story
            </span>
            {head && <InnerBlock block={head} section={section} scheme={scheme} ctx={ctx} align="left" />}
          </div>
          <div className="flex flex-col items-start gap-4 md:pt-1">
            {rest.map((b) => (
              <InnerBlock key={b.id} block={b} section={section} scheme={scheme} ctx={ctx} align="left" />
            ))}
          </div>
        </div>
      </Boxed>
    );
  }

  if (style === 'bold') {
    const stats = [
      ['10k+', 'Happy orders'],
      ['4.9★', 'Avg. rating'],
      ['60-day', 'Easy returns'],
    ];
    return (
      <Boxed>
        <div className="max-w-2xl mx-auto text-center flex flex-col items-center gap-4">{renderAll()}</div>
        <div className="grid grid-cols-3 gap-4 max-w-2xl mx-auto mt-9">
          {stats.map(([n, l], i) => (
            <div
              key={i}
              className="text-center rounded-xl py-4"
              style={{ background: tint(scheme.text, 0.05) }}
            >
              <p
                className="text-2xl font-bold tabular-nums"
                style={{ fontFamily: stack(theme.headingFont), color: scheme.text }}
              >
                {n}
              </p>
              <p className="text-[11px] uppercase tracking-wide mt-1" style={{ color: scheme.muted }}>
                {l}
              </p>
            </div>
          ))}
        </div>
      </Boxed>
    );
  }

  if (style === 'minimal') {
    return (
      <Boxed>
        <div className="max-w-xl flex flex-col items-start gap-3">{renderAll()}</div>
      </Boxed>
    );
  }

  // soft
  return (
    <Boxed>
      <div className="max-w-xl mx-auto text-center flex flex-col items-center gap-4">
        <span className="w-12 h-1.5 rounded-full" style={{ background: scheme.btnBg }} />
        {renderAll()}
      </div>
    </Boxed>
  );
}

// ── Newsletter archetypes ───────────────────────────────────────────────
function LNewsletter({ section, scheme, ctx }) {
  const theme = useTheme();
  const style = theme.layoutStyle;
  const s = section.settings || {};
  const Form = ({ variant }) => (
    <NewsletterForm section={section} scheme={scheme} ctx={ctx} variant={variant} />
  );
  const Head = ({ size, weight = 700 }) => (
    <h2
      className="font-bold tracking-tight"
      style={{
        fontFamily: stack(theme.headingFont),
        color: scheme.text,
        fontSize: size,
        letterSpacing: '-0.02em',
        fontWeight: weight,
      }}
    >
      {s.heading}
    </h2>
  );
  const Text = s.text ? (
    <p className="leading-relaxed mt-2" style={{ color: scheme.muted, fontSize: 15 }}>
      {s.text}
    </p>
  ) : null;

  if (style === 'editorial') {
    return (
      <Boxed>
        <div className="grid md:grid-cols-2 gap-8 lg:gap-16 items-center py-2">
          <div>
            <span
              className="block text-[11px] font-mono uppercase tracking-[0.22em] mb-3"
              style={{ color: scheme.muted }}
            >
              Newsletter
            </span>
            <Head size={30} />
            {Text}
          </div>
          <Form variant="underline" />
        </div>
      </Boxed>
    );
  }

  if (style === 'bold') {
    return (
      <Boxed>
        <div className="grid md:grid-cols-2 gap-8 items-center">
          <div>
            <Head size={30} />
            {Text}
          </div>
          <Form variant="filled" />
        </div>
      </Boxed>
    );
  }

  if (style === 'minimal') {
    return (
      <Boxed>
        <div className="max-w-md mx-auto text-center">
          <span
            className="block text-[10px] font-mono uppercase tracking-[0.3em] mb-3"
            style={{ color: scheme.muted }}
          >
            Newsletter
          </span>
          <Head size={24} weight={500} />
          {Text && <div className="flex justify-center">{Text}</div>}
          <div className="mt-6">
            <Form variant="underline-center" />
          </div>
        </div>
      </Boxed>
    );
  }

  // soft
  return (
    <Boxed>
      <div
        className="max-w-xl mx-auto text-center rounded-3xl px-8 py-10"
        style={{ background: tint(scheme.btnBg, 0.1) }}
      >
        <Head size={26} />
        {Text && <div className="flex justify-center">{Text}</div>}
        <div className="mt-6">
          <Form variant="pill" />
        </div>
      </div>
    </Boxed>
  );
}

// Shared archetype newsletter form (wired to the real subscribe endpoint).
function NewsletterForm({ section, scheme, ctx, variant }) {
  const s = section.settings || {};
  const [email, setEmail] = useState('');
  const [state, setState] = useState('idle');
  const submit = async (e) => {
    e.preventDefault();
    if (ctx?.editable || !email || state === 'busy') return;
    setState('busy');
    try {
      await ctx?.onNewsletter?.(email);
      setState('done');
    } catch {
      setState('error');
    }
  };
  const cta = s.cta || 'Subscribe';
  if (state === 'done') {
    return (
      <p className="text-[15px] font-medium inline-flex items-center gap-1.5" style={{ color: scheme.text }}>
        <I.checkCircle size={16} /> You&rsquo;re on the list — welcome!
      </p>
    );
  }
  const input = (extra, st) => (
    <input
      type="email"
      required
      value={email}
      onChange={(e) => setEmail(e.target.value)}
      placeholder="you@example.com"
      aria-label="Email address"
      className={cn('flex-1 outline-none', extra)}
      style={st}
    />
  );
  if (variant === 'underline' || variant === 'underline-center') {
    const centered = variant === 'underline-center';
    return (
      <form onSubmit={submit} className={cn('w-full', centered && 'max-w-sm mx-auto')}>
        <div className="flex items-center border-b pb-2" style={{ borderColor: tint(scheme.text, 0.3) }}>
          {input(cn('bg-transparent text-base', centered && 'text-center text-sm'), { color: scheme.text })}
          <button
            type="submit"
            disabled={state === 'busy'}
            className="inline-flex items-center gap-1.5 text-sm font-semibold whitespace-nowrap"
            style={{ color: scheme.text }}
          >
            {cta} <I.arrowRight size={15} />
          </button>
        </div>
        <p className="text-[12px] mt-3" style={{ color: scheme.muted }}>
          No spam. Unsubscribe anytime.
        </p>
      </form>
    );
  }
  const rounded = variant === 'pill';
  const fieldStyle = {
    background: tint(scheme.text, 0.06),
    color: scheme.text,
    border: `1px solid ${tint(scheme.text, 0.16)}`,
  };
  return (
    <form onSubmit={submit} className="flex gap-2 w-full max-w-md">
      {input(cn('h-12 px-4 text-sm', rounded ? 'rounded-full' : 'rounded-lg'), fieldStyle)}
      <button
        type="submit"
        disabled={state === 'busy'}
        className={cn(
          'h-12 px-6 text-sm font-bold whitespace-nowrap hover:opacity-90 disabled:opacity-60',
          rounded ? 'rounded-full' : 'rounded-lg',
        )}
        style={{ background: scheme.btnBg, color: scheme.btnText }}
      >
        {state === 'busy' ? '…' : cta}
      </button>
    </form>
  );
}

// ── Collection list archetypes ──────────────────────────────────────────
function LCollectionList({ section, scheme, ctx }) {
  const theme = useTheme();
  const style = theme.layoutStyle;
  const all = Array.isArray(ctx?.categories) ? ctx.categories : [];
  const s = section.settings || {};
  const list = s.category_ids?.length
    ? s.category_ids.map((id) => all.find((c) => c.id === id)).filter(Boolean)
    : all.slice(0, 6);
  const href = (c) => (ctx?.editable ? undefined : `${ctx?.storeBase || ''}/category/${c.slug}`);
  const bg = (c) =>
    c.image_url
      ? `url(${c.image_url})`
      : `linear-gradient(135deg, ${schemeOf(theme, 's3').bg}, ${tint(scheme.text, 0.5)})`;
  if (list.length === 0) {
    return (
      <Boxed>
        <LHead
          section={section}
          scheme={scheme}
          idx={style === 'editorial' ? 3 : undefined}
          defaultEyebrow="Collections"
        />
        <EmptyHint scheme={scheme} label="Create categories to fill this section" />
      </Boxed>
    );
  }

  if (style === 'editorial') {
    return (
      <Boxed>
        <LHead section={section} scheme={scheme} idx={3} defaultEyebrow="Collections" />
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 auto-rows-[200px]">
          {list.map((c, i) => (
            <a
              key={c.id}
              href={href(c)}
              className={cn(
                'relative overflow-hidden flex items-end p-5 group/cl',
                i === 0 && 'md:col-span-2 md:row-span-2',
              )}
              style={{
                backgroundImage: bg(c),
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                borderRadius: theme.radius ?? 0,
              }}
            >
              <span
                className="absolute inset-0"
                style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.55), rgba(0,0,0,0.05))' }}
              />
              <div className="relative">
                <span className="block text-[10px] font-mono uppercase tracking-[0.16em] text-white/70 mb-1">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span
                  className="text-white font-bold tracking-tight block"
                  style={{ fontFamily: stack(theme.headingFont), fontSize: i === 0 ? 28 : 18 }}
                >
                  {c.name}
                </span>
              </div>
            </a>
          ))}
        </div>
      </Boxed>
    );
  }

  if (style === 'bold') {
    return (
      <Boxed>
        <LHead section={section} scheme={scheme} defaultEyebrow="Shop by category" />
        <div
          className="grid gap-4"
          style={{ gridTemplateColumns: `repeat(${Math.min(list.length, 4) || 1}, minmax(0,1fr))` }}
        >
          {list.map((c) => (
            <a
              key={c.id}
              href={href(c)}
              className="relative aspect-[3/4] overflow-hidden flex items-end p-4 group/cl"
              style={{
                backgroundImage: bg(c),
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                borderRadius: Math.max(theme.radius ?? 12, 10),
              }}
            >
              <span className="absolute inset-0" style={{ background: 'rgba(0,0,0,0.28)' }} />
              <div className="relative flex items-center justify-between w-full">
                <span className="text-white font-bold tracking-tight text-[17px]">{c.name}</span>
                <span className="w-8 h-8 rounded-full bg-white/95 flex items-center justify-center shrink-0">
                  <I.arrowRight size={14} className="text-slate-900" />
                </span>
              </div>
            </a>
          ))}
        </div>
      </Boxed>
    );
  }

  if (style === 'minimal') {
    return (
      <Boxed>
        <LHead section={section} scheme={scheme} defaultEyebrow="Browse" />
        <div
          className="grid gap-4"
          style={{ gridTemplateColumns: `repeat(${Math.min(list.length, 4) || 1}, minmax(0,1fr))` }}
        >
          {list.map((c) => (
            <a key={c.id} href={href(c)} className="group/cl block">
              <div
                className="relative aspect-square overflow-hidden mb-3"
                style={{ border: `1px solid ${tint(scheme.text, 0.16)}` }}
              >
                <span
                  className="absolute inset-0"
                  style={{ backgroundImage: bg(c), backgroundSize: 'cover', backgroundPosition: 'center' }}
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-medium tracking-tight" style={{ color: scheme.text }}>
                  {c.name}
                </span>
                <I.arrowRight size={13} style={{ color: scheme.muted }} />
              </div>
            </a>
          ))}
        </div>
      </Boxed>
    );
  }

  // soft
  return (
    <Boxed>
      <LHead section={section} scheme={scheme} defaultEyebrow="Find your match" />
      <div
        className="grid gap-5"
        style={{ gridTemplateColumns: `repeat(${Math.min(list.length, 4) || 1}, minmax(0,1fr))` }}
      >
        {list.map((c) => (
          <a key={c.id} href={href(c)} className="group/cl text-center block">
            <div
              className="relative aspect-square overflow-hidden mb-3 transition-transform group-hover/cl:-translate-y-1"
              style={{
                borderRadius: 24,
                boxShadow: shadowCss(theme.shadow === 'none' ? { shadow: 'md' } : theme),
              }}
            >
              <span
                className="absolute inset-0"
                style={{ backgroundImage: bg(c), backgroundSize: 'cover', backgroundPosition: 'center' }}
              />
            </div>
            <span className="text-[15px] font-semibold tracking-tight" style={{ color: scheme.text }}>
              {c.name}
            </span>
          </a>
        ))}
      </div>
    </Boxed>
  );
}

// ── Multicolumn archetypes ──────────────────────────────────────────────
function LMulticolumn({ section, scheme }) {
  const theme = useTheme();
  const style = theme.layoutStyle;
  const accent = scheme.btnBg;
  const blocks = blocksOf(section, ['icon_item']);

  if (style === 'editorial') {
    return (
      <Boxed>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {blocks.map((b, i) => (
            <div key={b.id} className="pt-5" style={{ borderTop: `2px solid ${scheme.text}` }}>
              <span className="block text-[12px] font-mono tabular-nums mb-3" style={{ color: accent }}>
                {String(i + 1).padStart(2, '0')}
              </span>
              <p
                className="text-[17px] font-semibold tracking-tight"
                style={{ fontFamily: stack(theme.headingFont), color: scheme.text }}
              >
                {b.text}
              </p>
              {b.sub && (
                <p className="text-[14px] mt-1.5 leading-relaxed" style={{ color: scheme.muted }}>
                  {b.sub}
                </p>
              )}
            </div>
          ))}
        </div>
      </Boxed>
    );
  }

  if (style === 'bold') {
    return (
      <Boxed>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {blocks.map((b) => {
            const Ic = I[b.ic] || I.check;
            return (
              <div
                key={b.id}
                className="rounded-2xl p-6"
                style={{
                  background: tint(scheme.text, 0.04),
                  border: `1px solid ${tint(scheme.text, 0.08)}`,
                }}
              >
                <span
                  className="inline-flex w-11 h-11 rounded-xl items-center justify-center mb-4"
                  style={{ background: accent, color: scheme.btnText }}
                >
                  <Ic size={19} />
                </span>
                <p className="text-[15px] font-bold" style={{ color: scheme.text }}>
                  {b.text}
                </p>
                {b.sub && (
                  <p className="text-[13px] mt-1" style={{ color: scheme.muted }}>
                    {b.sub}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </Boxed>
    );
  }

  if (style === 'minimal') {
    return (
      <Boxed>
        <div className="grid grid-cols-1 md:grid-cols-3">
          {blocks.map((b, i) => {
            const Ic = I[b.ic] || I.check;
            return (
              <div
                key={b.id}
                className={cn('px-6 text-center md:text-left', i > 0 && 'md:border-l')}
                style={{ borderColor: tint(scheme.text, 0.16) }}
              >
                <Ic size={18} style={{ color: scheme.text }} className="mx-auto md:mx-0 mb-3" />
                <p className="text-[14px] font-medium" style={{ color: scheme.text }}>
                  {b.text}
                </p>
                {b.sub && (
                  <p className="text-[13px] mt-1" style={{ color: scheme.muted }}>
                    {b.sub}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </Boxed>
    );
  }

  // soft
  return (
    <Boxed>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {blocks.map((b) => {
          const Ic = I[b.ic] || I.check;
          return (
            <div
              key={b.id}
              className="text-center rounded-3xl p-6"
              style={{ background: tint(accent, 0.07) }}
            >
              <span
                className="inline-flex w-14 h-14 rounded-full items-center justify-center mb-4"
                style={{ background: tint(accent, 0.18), color: accent }}
              >
                <Ic size={22} />
              </span>
              <p className="text-[15px] font-bold" style={{ color: scheme.text }}>
                {b.text}
              </p>
              {b.sub && (
                <p className="text-[13px] mt-1" style={{ color: scheme.muted }}>
                  {b.sub}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </Boxed>
  );
}

export const SECTION_COMPONENTS = {
  hero: HeroSection,
  slideshow: SlideshowSection,
  image_banner: ImageBannerSection,
  video: VideoSection,
  gallery: GallerySection,
  image_text: ImageTextSection,
  countdown: CountdownSection,
  marquee: MarqueeSection,
  rich_text: RichTextSection,
  multicolumn: MulticolumnSection,
  columns: ColumnsSection,
  collection_list: CollectionListSection,
  product_grid: ProductGridSection,
  featured_product: FeaturedProductSection,
  hotspot_image: HotspotImageSection,
  testimonials: TestimonialsSection,
  logo_list: LogoListSection,
  newsletter: NewsletterSection,
  faq: FaqSection,
  contact_form: ContactFormSection,
};

/**
 * One rendered section band: scheme background, theme-scaled padding,
 * boxed/full width handled inside each component via <Boxed>.
 *
 * Responsive overrides and device visibility rules (EPIC 13.8 / 13.15)
 * are emitted as CSS custom properties and classes rather than resolved
 * here, because .sf-doc is a CSS container — container queries give the
 * right answer on a real phone AND inside the editor's 390px device
 * frame, where matchMedia would report the browser window instead.
 *
 * Schedule and audience rules have nothing to do with width, so those are
 * evaluated in JS via the shared sectionVisibility().
 */
export function Section({ section, ctx }) {
  const theme = useTheme();
  const Comp = SECTION_COMPONENTS[section.type];
  if (!Comp) return null;

  // The section the merchant is editing must stay on the canvas whatever
  // its rules say, otherwise scheduling a section makes it uneditable.
  const { visible, reason } = sectionVisibility(section, { now: ctx?.now, customer: ctx?.customer });
  if (!visible && !ctx?.editable) return null;

  const scheme = schemeOf(theme, section.scheme || 's1');
  const pad = sectionPad(section, theme);

  // Desktop base + per-breakpoint override layers. A layer only emits the
  // properties it actually sets; the CSS falls back to the base for the rest.
  const vars = {
    '--sf-bg': scheme.bg,
    '--sf-fg': scheme.text,
    '--sf-muted': scheme.muted,
    '--sf-pt': `${pad.paddingTop}px`,
    '--sf-pb': `${pad.paddingBottom}px`,
  };
  for (const [bp, suffix] of [
    ['tablet', 't'],
    ['mobile', 'm'],
  ]) {
    const layer = section.responsive?.[bp];
    if (!layer) continue;
    if (layer.scheme) {
      // Foreground colours travel with the background. Without --sf-muted
      // and the var-based text colours below, a light-on-dark override
      // would repaint the band and leave the copy in the desktop
      // scheme's ink — dark text on a dark background.
      const s = schemeOf(theme, layer.scheme);
      vars[`--sf-bg-${suffix}`] = s.bg;
      vars[`--sf-fg-${suffix}`] = s.text;
      vars[`--sf-muted-${suffix}`] = s.muted;
    }
    const k = Number(theme.space) || 1;
    if (layer.padTop !== undefined) vars[`--sf-pt-${suffix}`] = `${Math.round(layer.padTop * k)}px`;
    if (layer.padBottom !== undefined) vars[`--sf-pb-${suffix}`] = `${Math.round(layer.padBottom * k)}px`;
  }

  return (
    <section
      className={cn('sf-sec', deviceVisibilityClass(section), alignOverrideClass(section))}
      style={{ ...vars, fontFamily: stack(theme.bodyFont) }}
      // Dimmed on the canvas so the merchant can see at a glance that
      // visitors won't get this one; the toolbar badge says why.
      data-hidden={!visible ? reason : undefined}
    >
      <Comp section={section} scheme={scheme} ctx={ctx} />
    </section>
  );
}

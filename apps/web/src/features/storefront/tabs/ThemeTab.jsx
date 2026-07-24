import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  STORE_THEMES,
  THEME_CATEGORIES,
  themeHomeSections,
  sectionDefaults,
  themeChromeLayout,
} from '@elvera/shared';
import { I } from '@/components/ui/icon';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/cn';
import { useAuth } from '@/lib/auth';
import { ensureGoogleFont } from '@/lib/fonts';
import { useQueryClient } from '@tanstack/react-query';
import {
  useStorePages,
  flattenPages,
  createStorePageApi,
  createPageVersionApi,
  updatePageVersionApi,
} from '@/lib/queries/storefront';
import { useProducts, flattenProducts } from '@/lib/queries/product';
import { useCategories } from '@/lib/queries/category';
import { ScaledDocument } from '../document/ScaledDocument';

/**
 * Theme store — every theme is a complete, ready-made storefront rendered
 * as a real scaled-down preview (the same StoreDocument renderer the
 * editor and live site use, fed with the workspace's real products).
 *
 * "Use theme" applies the token set to store settings (live immediately —
 * colours/type restyle the existing site) and seeds a hidden "<Theme>
 * starter" working version on the Home page with the theme's curated
 * sections, published from the editor when ready.
 */

function settingsFor(t) {
  // A believable, fully-dressed preview: theme + announcement + the
  // theme's brand voice, plus sample contact details, footer columns and
  // socials so the merchant sees the COMPLETE storefront — not a bare shell.
  return {
    store_name: t.brand,
    store_tagline: t.tagline,
    store_address: '101 Business Plaza, Sydney NSW 2000',
    store_phone: '+61 2 8000 1234',
    store_email: `hello@${t.brand.toLowerCase().replace(/[^a-z0-9]+/g, '')}.co`,
    theme: t.theme,
    announcement: t.announcement,
    navigation_links: [
      { label: 'Shop', url: '#' },
      { label: 'Collections', url: '#' },
      { label: 'About', url: '#' },
      { label: 'Contact', url: '#' },
    ],
    storefront_footer: {
      layout: 'columns',
      scheme: 's2',
      tagline: t.tagline,
      columns: [
        {
          title: 'Help & information',
          links: [
            { label: 'About', href: '/about' },
            { label: 'FAQs', href: '/faqs' },
            { label: 'Contact us', href: '/contact' },
            { label: 'Shipping & returns', href: '/shipping' },
          ],
        },
        {
          title: `${t.brand} collections`,
          links: [
            { label: 'New arrivals', href: '/' },
            { label: 'Bestsellers', href: '/' },
            { label: 'Most popular', href: '/' },
            { label: 'Accessories', href: '/' },
          ],
        },
      ],
      socials: [
        { platform: 'facebook', url: 'https://facebook.com' },
        { platform: 'instagram', url: 'https://instagram.com' },
        { platform: 'youtube', url: 'https://youtube.com' },
      ],
      showContact: true,
      showNewsletter: true,
      showPayments: true,
      showBackToTop: true,
    },
  };
}

const sectionsCache = {};
function previewSections(t) {
  if (!sectionsCache[t.id]) sectionsCache[t.id] = themeHomeSections(t);
  return sectionsCache[t.id];
}

// ── Per-page preview compositions for the live-preview modal ──
const PREVIEW_PAGES = [
  { id: 'home', label: 'Home' },
  { id: 'shop', label: 'Shop' },
  { id: 'product', label: 'Product' },
  { id: 'about', label: 'About' },
  { id: 'cart', label: 'Cart' },
];

function mk(type, scheme, settings = {}, texts = null) {
  const s = sectionDefaults(type);
  s.scheme = scheme;
  s.settings = { ...s.settings, ...settings };
  if (texts) {
    const [heading, paragraph, button] = texts;
    for (const b of s.blocks || []) {
      if (b.type === 'heading' && heading) b.text = heading;
      if (b.type === 'text' && paragraph) b.text = paragraph;
      if (b.type === 'button' && button) b.text = button;
    }
  }
  return s;
}

function pageSections(t, pageId, products) {
  if (pageId === 'home') return previewSections(t);
  const firstProduct = products?.[0]?.id || '';
  switch (pageId) {
    case 'shop':
      return [
        mk('image_banner', 's2', { minH: 220, overlay: 0 }, [
          'Shop all',
          'The full range — new drops first.',
          '',
        ]),
        mk('product_grid', 's1', { heading: '', count: 12, columns: 4 }),
      ];
    case 'product':
      return [
        mk('featured_product', 's1', { product_id: firstProduct, layout: 'split' }),
        mk('multicolumn', 's2'),
        mk('product_grid', 's1', { heading: 'You may also like', count: 4, columns: 4 }),
        mk('faq', 's1'),
      ];
    case 'about':
      return [
        mk('image_banner', 's3', { minH: 300 }, ['Our story', 'Why we started, and what we stand for.', '']),
        mk('rich_text', 's1', {}, [
          'Made with intent',
          'We started in a garage with one product and a strong opinion about quality. Everything since has followed the same rule: make it properly, or not at all.',
          'Shop the range',
        ]),
        mk('image_text', 's2', { imageSide: 'left' }, [
          'People first',
          'A small team, real customer support, and packaging that doesn’t fight back.',
          'Get in touch',
        ]),
        mk('logo_list', 's1'),
        mk('newsletter', 's4'),
      ];
    case 'cart':
      return [
        mk('rich_text', 's1', { align: 'center' }, [
          'Your cart',
          'Checkout is one step — shipping and GST are calculated for you.',
          'Checkout securely',
        ]),
        mk('product_grid', 's2', { heading: 'You may also like', count: 4, columns: 4 }),
        mk('multicolumn', 's1'),
      ];
    default:
      return previewSections(t);
  }
}

function currentThemeOf(settings) {
  const th = settings?.theme;
  if (!th) return null;
  return (
    STORE_THEMES.find(
      (t) =>
        t.theme.headingFont === th.headingFont &&
        t.theme.bodyFont === th.bodyFont &&
        t.theme.schemes?.[0]?.bg === th.schemes?.[0]?.bg,
    ) || null
  );
}

// Catalogue-theme wrapper around the shared scaled-preview renderer.
function ScaledStore({
  storeTheme,
  sections,
  designWidth = 1240,
  heightRatio = 0.8,
  fullHeight = false,
  ctx,
}) {
  return (
    <ScaledDocument
      settings={settingsFor(storeTheme)}
      sections={sections || previewSections(storeTheme)}
      ctx={ctx}
      designWidth={designWidth}
      heightRatio={heightRatio}
      fullHeight={fullHeight}
    />
  );
}

const chipCls = (active) =>
  cn(
    'px-3 h-8 rounded-full text-xs font-medium border transition-colors whitespace-nowrap',
    active
      ? 'bg-slate-900 text-white border-slate-900'
      : 'border-slate-200 text-slate-600 hover:border-slate-400 hover:text-slate-900',
  );

export function ThemeTab({ settings }) {
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;

  const [cat, setCat] = useState('All');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('featured');
  const [preview, setPreview] = useState(null);
  const [settingUp, setSettingUp] = useState(null);
  // Theme pending a working-version name (the "name this version" prompt).
  const [namePrompt, setNamePrompt] = useState(null);

  // Real catalogue data feeds the previews' commerce sections.
  const productsQ = useProducts(workspaceId, { visible_website: true, limit: 24 });
  const categoriesQ = useCategories(workspaceId);
  const previewCtx = useMemo(
    () => ({ products: flattenProducts(productsQ), categories: categoriesQ.data || [] }),
    [productsQ, categoriesQ.data],
  );

  const qc = useQueryClient();
  const pagesQ = useStorePages(workspaceId);
  const pages = flattenPages(pagesQ);
  const home = pages.find((p) => p.page_type === 'home' && p.slug === '');

  const current = currentThemeOf(settings);

  // Previews render the merchant's REAL catalogue — hold the gallery behind
  // skeletons until settings, products, categories and pages are in, so the
  // cards arrive fully dressed instead of popping in half-built.
  const loading = !settings || productsQ.isLoading || categoriesQ.isLoading || pagesQ.isLoading;

  useEffect(() => {
    STORE_THEMES.forEach((t) => {
      ensureGoogleFont(t.theme.headingFont);
      ensureGoogleFont(t.theme.bodyFont);
    });
  }, []);

  let list = STORE_THEMES.filter(
    (t) =>
      (cat === 'All' || t.cat === cat) &&
      (!q || `${t.name} ${t.tagline} ${t.tags.join(' ')} ${t.cat}`.toLowerCase().includes(q.toLowerCase())),
  );
  if (sort === 'az') list = [...list].sort((a, b) => a.name.localeCompare(b.name));

  // Applying a theme stages a single, named working version that spans
  // EVERY page — one coherent design iteration the merchant can refine and
  // publish page-by-page while the live site stays untouched.
  const applyTheme = async (t, versionName) => {
    setSettingUp(t);
    try {
      // The theme is STAGED on the working version — the live store keeps its
      // current look until this version is published. The chrome (theme +
      // announcement + footer) rides on every page's version so the whole
      // iteration is isolated and consistent.
      // Each theme carries its own header + footer treatment so the chrome
      // matches the theme's personality (centred / split / minimal headers;
      // columns / minimal / brand footers).
      const cl = themeChromeLayout(t.id);
      const chrome = {
        theme: structuredClone(t.theme),
        announcement: t.announcement ? structuredClone(t.announcement) : null,
        storefront_header: {
          ...(settings?.storefront_header ?? {
            sticky: true,
            showSearch: true,
            showCart: true,
            showAccount: true,
            menuAlign: 'right',
            menu: [],
          }),
          layout: cl.header,
        },
        storefront_footer: {
          ...(settings?.storefront_footer ?? {
            scheme: 's2',
            tagline: t.tagline || '',
            columns: [
              {
                title: 'Help & information',
                links: [
                  { label: 'Contact us', href: '/' },
                  { label: 'Shipping & returns', href: '/' },
                ],
              },
            ],
            socials: [],
            showContact: true,
            showNewsletter: true,
            showPayments: true,
            showBackToTop: true,
          }),
          layout: cl.footer,
        },
      };
      // Section layouts to seed per singleton page; custom / category-
      // override pages get a clone of their current live version instead, so
      // the named working version exists on EVERY page as one set.
      const seedFor = (pg) => {
        if (pg.slug !== '') return null; // custom + category overrides → clone live
        switch (pg.page_type) {
          case 'home':
            return themeHomeSections(t);
          case 'product':
            return [mk('multicolumn', 's2'), mk('faq', 's1')];
          case 'category':
            return [mk('image_banner', 's2', { minH: 240, overlay: 0 })];
          case 'cart':
            return [mk('product_grid', 's2', { heading: 'You may also like', count: 4, columns: 4 })];
          case 'checkout':
            return [mk('multicolumn', 's1')];
          default:
            return null;
        }
      };

      // A ready-made About page when the store doesn't have one — created
      // first so it's included in the working-version pass below.
      let allPages = pages;
      if (!pages.some((p) => p.page_type === 'custom' && p.slug === 'about')) {
        try {
          const created = await createStorePageApi(workspaceId, {
            page_type: 'custom',
            slug: 'about',
            title: 'About',
            blocks: pageSections(t, 'about', []),
            is_published: false,
          });
          if (created?.data) allPages = [...pages, created.data];
        } catch {
          /* best-effort */
        }
      }

      let seeded = 0;
      let homeVersionId = null;
      for (const pg of allPages) {
        try {
          const seed = seedFor(pg);
          // Create the named working version with the staged chrome; for
          // seeded pages we then write the theme's section layout.
          const res = await createPageVersionApi(workspaceId, pg.id, versionName, chrome);
          if (seed) await updatePageVersionApi(workspaceId, pg.id, res?.data?.id, seed);
          if (pg.page_type === 'home' && pg.slug === '') homeVersionId = res?.data?.id;
          seeded += 1;
        } catch {
          // One page failing shouldn't abort the rest of the theme setup.
        }
      }
      qc.invalidateQueries({ queryKey: ['storefront-pages', workspaceId] });
      qc.invalidateQueries({ queryKey: ['storefront-page-versions', workspaceId] });

      toast.success(
        seeded > 0
          ? `"${versionName}" staged across ${seeded} page${seeded === 1 ? '' : 's'} — your live store is unchanged. Refine it, then publish to go live`
          : `${t.name} applied`,
      );
      if (home) {
        // Land the merchant straight on the staged working version of Home.
        const url = homeVersionId
          ? `/storefront/editor/${home.id}?version=${homeVersionId}`
          : `/storefront/editor/${home.id}`;
        const win = window.open(url, '_blank');
        if (!win) toast.info(`Open Pages → Home to customise the "${versionName}" version`);
      }
    } catch (err) {
      toast.error(err.message || 'Failed to apply theme');
    } finally {
      setSettingUp(null);
    }
  };

  const customise = () => {
    if (!home) return;
    const win = window.open(`/storefront/editor/${home.id}`, '_blank');
    if (!win) window.location.assign(`/storefront/editor/${home.id}`);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 p-4 rounded-lg bg-slate-900 text-white">
        <I.sparkle size={14} className="shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-semibold">Pick a theme, then make it yours</p>
          <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
            Every theme is a complete, ready-made storefront. When you apply one you&rsquo;ll name a
            <span className="font-medium"> working version</span> — the theme&rsquo;s layout is staged under
            that name on every page so you can refine the whole site, then publish it page by page. Your live
            store stays untouched until you do.
          </p>
        </div>
      </div>

      {loading ? (
        <ThemeTabSkeleton />
      ) : (
        <>
          {current && (
            <CurrentThemeBanner
              t={current}
              ctx={previewCtx}
              slug={currentWorkspace?.slug}
              onCustomise={customise}
              onPreview={() => setPreview(current)}
            />
          )}

          <div>
            <p className="text-sm font-semibold text-slate-900 mb-3">Browse themes</p>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <div className="flex items-center gap-1.5 flex-wrap flex-1">
                {THEME_CATEGORIES.map((c) => (
                  <button key={c} onClick={() => setCat(c)} className={chipCls(cat === c)}>
                    {c}
                  </button>
                ))}
              </div>
              <div className="relative w-44">
                <I.search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <Input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search themes…"
                  className="pl-9 h-9"
                />
              </div>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="h-9 w-32 rounded-lg border border-slate-200 bg-white px-2.5 text-sm"
              >
                <option value="featured">Featured</option>
                <option value="az">A–Z</option>
              </select>
            </div>
            <p className="text-xs text-slate-500 mb-3">
              {list.length} {list.length === 1 ? 'theme' : 'themes'} · all included with your plan
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {list.map((t) => (
                <ThemeCard
                  key={t.id}
                  t={t}
                  ctx={previewCtx}
                  current={current?.id === t.id}
                  onPreview={setPreview}
                  onUse={setNamePrompt}
                  onCustomise={customise}
                  busy={!!settingUp}
                />
              ))}
            </div>
            {list.length === 0 && (
              <Card className="p-10 text-center">
                <I.search size={20} className="mx-auto text-slate-300 mb-2" />
                <p className="text-sm text-slate-500">No themes match “{q}”.</p>
              </Card>
            )}
          </div>
        </>
      )}

      <ThemePreviewModal
        t={preview}
        ctx={previewCtx}
        current={current?.id === preview?.id}
        onClose={() => setPreview(null)}
        onUse={(t) => {
          setPreview(null);
          setNamePrompt(t);
        }}
      />

      <VersionNameModal
        theme={namePrompt}
        busy={!!settingUp}
        onClose={() => setNamePrompt(null)}
        onConfirm={(name) => {
          const t = namePrompt;
          setNamePrompt(null);
          applyTheme(t, name);
        }}
      />

      <SetupEnvironment t={settingUp} />
    </div>
  );
}

// ── "Name this version" prompt — shown before a theme is applied so the
// whole design iteration lands as one named working version across pages. ──
function VersionNameModal({ theme, busy, onClose, onConfirm }) {
  const [name, setName] = useState('');
  useEffect(() => {
    if (theme) setName(`${theme.name} redesign`);
  }, [theme]);
  if (!theme) return null;
  const valid = name.trim().length > 0;
  return (
    <Modal
      open
      onClose={busy ? undefined : onClose}
      title="Name this working version"
      description={`"${theme.name}" will be staged as a hidden working version on every page — your live store stays exactly as it is until you publish each page.`}
      icon={<I.layers size={16} />}
      tone="blue"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={() => valid && onConfirm(name.trim())} disabled={!valid || busy}>
            {busy ? 'Setting up…' : 'Create version'}
          </Button>
        </>
      }
    >
      <Label className="mb-1.5 block">Version name</Label>
      <Input
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="e.g. Winter 2026 redesign"
        onKeyDown={(e) => {
          if (e.key === 'Enter' && valid && !busy) onConfirm(name.trim());
        }}
      />
      <p className="text-[11px] text-slate-500 mt-2 leading-relaxed">
        You&rsquo;ll find this version in every page&rsquo;s editor. Refine it, then publish page by page to
        take it live. Applying another theme later creates a separate named version.
      </p>
    </Modal>
  );
}

// ── Loading skeleton — mirrors the real layout (current-theme banner,
// filter chips, theme-card grid) so the page doesn't jump when data lands. ──
function ThemeTabSkeleton() {
  return (
    <>
      <Card className="overflow-hidden">
        <div className="grid sm:grid-cols-[300px_1fr]">
          <Skeleton className="h-52 rounded-none border-b sm:border-b-0 sm:border-r border-slate-100" />
          <div className="p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Skeleton className="h-6 w-28 rounded-full" />
              <Skeleton className="h-3 w-16" />
            </div>
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-3.5 w-72 max-w-full" />
            <div className="flex gap-1.5">
              <Skeleton className="h-5 w-14 rounded" />
              <Skeleton className="h-5 w-14 rounded" />
            </div>
            <div className="flex gap-2 pt-4">
              <Skeleton className="h-10 w-40 rounded-lg" />
              <Skeleton className="h-10 w-28 rounded-lg" />
            </div>
          </div>
        </div>
      </Card>

      <div>
        <Skeleton className="h-4 w-32 mb-3" />
        <div className="flex flex-wrap items-center gap-2 mb-3">
          {Array.from({ length: 9 }).map((_, i) => (
            <Skeleton key={i} className="h-8 rounded-full" style={{ width: 56 + ((i * 23) % 40) }} />
          ))}
          <Skeleton className="h-9 w-44 rounded-lg ml-auto" />
          <Skeleton className="h-9 w-32 rounded-lg" />
        </div>
        <Skeleton className="h-3 w-48 mb-3" />
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i} className="overflow-hidden">
              <Skeleton className="h-56 rounded-none" />
              <div className="p-4 space-y-2.5 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-3 w-10" />
                </div>
                <Skeleton className="h-3 w-full" />
                <div className="flex gap-1.5">
                  <Skeleton className="h-5 w-14 rounded" />
                  <Skeleton className="h-5 w-16 rounded" />
                </div>
                <div className="flex gap-2 pt-1.5">
                  <Skeleton className="h-9 flex-1 rounded-lg" />
                  <Skeleton className="h-9 flex-1 rounded-lg" />
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </>
  );
}

// ── Current theme banner ──
function CurrentThemeBanner({ t, ctx, slug, onCustomise, onPreview }) {
  return (
    <Card className="overflow-hidden">
      <div className="grid sm:grid-cols-[300px_1fr]">
        <div
          className="relative border-b sm:border-b-0 sm:border-r border-slate-100 cursor-pointer"
          onClick={onPreview}
        >
          <ScaledStore storeTheme={t} ctx={ctx} heightRatio={0.72} />
          <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-white/90 to-transparent pointer-events-none" />
        </div>
        <div className="p-5 flex flex-col">
          <div className="flex items-center gap-2 mb-2">
            <Badge tone="green" size="md">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Current theme
            </Badge>
            <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">{t.cat}</span>
          </div>
          <h3 className="text-xl font-bold text-slate-900 tracking-tight">{t.name}</h3>
          <p className="text-sm text-slate-500 mt-1 leading-relaxed max-w-md">{t.tagline}</p>
          <div className="flex items-center gap-1.5 mt-3">
            {t.tags.map((tag) => (
              <span key={tag} className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">
                {tag}
              </span>
            ))}
          </div>
          <div className="flex items-center gap-2 mt-auto pt-5 flex-wrap">
            <Button variant="primary" onClick={onCustomise}>
              <I.edit size={13} /> Customise theme
            </Button>
            <Button variant="outline" onClick={onPreview}>
              <I.eye size={13} /> Preview
            </Button>
            {slug ? (
              <a
                href={`/store/${slug}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg text-sm font-medium text-slate-500 hover:text-slate-900 ml-auto"
              >
                View live store <I.external size={12} />
              </a>
            ) : null}
          </div>
        </div>
      </div>
    </Card>
  );
}

// ── Theme card ──
function ThemeCard({ t, ctx, current, onPreview, onUse, onCustomise, busy }) {
  return (
    <Card className="overflow-hidden flex flex-col transition-all hover:border-slate-300 hover:shadow-md">
      <div className="relative cursor-pointer group/th" onClick={() => onPreview(t)}>
        <ScaledStore storeTheme={t} ctx={ctx} heightRatio={0.84} />
        <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-white to-transparent pointer-events-none" />
        <div className="absolute top-3 left-3 flex gap-1.5">
          {current && (
            <Badge tone="green" size="sm">
              Current
            </Badge>
          )}
          {t.badge && !current && (
            <Badge tone={t.badge === 'New' ? 'blue' : 'amber'} size="sm">
              {t.badge}
            </Badge>
          )}
        </div>
        <div className="absolute inset-0 flex items-center justify-center bg-slate-900/0 group-hover/th:bg-slate-900/30 opacity-0 group-hover/th:opacity-100 transition-all">
          <span className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-white text-slate-900 text-sm font-semibold shadow-lg">
            <I.eye size={14} /> Live preview
          </span>
        </div>
      </div>
      <div className="p-4 border-t border-slate-100 flex flex-col flex-1">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="font-semibold text-slate-900 truncate">{t.name}</p>
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 shrink-0">
                {t.cat}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed line-clamp-2">{t.tagline}</p>
          </div>
          <span className="text-[11px] font-mono font-semibold text-emerald-600 shrink-0">Free</span>
        </div>
        <div className="flex items-center gap-1.5 mt-2.5 flex-wrap">
          {t.tags.map((tag) => (
            <span key={tag} className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">
              {tag}
            </span>
          ))}
        </div>
        <div className="flex gap-2 mt-3.5 pt-0.5">
          <Button size="sm" variant="outline" className="flex-1" onClick={() => onPreview(t)}>
            <I.eye size={12} /> Preview
          </Button>
          <Button
            size="sm"
            variant="primary"
            className="flex-1"
            disabled={busy}
            onClick={() => (current ? onCustomise() : onUse(t))}
          >
            {current ? 'Customise' : 'Use theme'} <I.arrowRight size={12} />
          </Button>
        </div>
      </div>
    </Card>
  );
}

// ── Full live-preview modal (desktop / mobile) ──
function ThemePreviewModal({ t, ctx, current, onClose, onUse }) {
  const [vp, setVp] = useState('desktop');
  const [pageId, setPageId] = useState('home');
  const scrollRef = useRef(null);
  useEffect(() => {
    if (!t) return undefined;
    setVp('desktop');
    setPageId('home');
    const h = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [t, onClose]);
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [vp, pageId]);
  const sections = useMemo(
    () => (t ? pageSections(t, pageId, ctx?.products) : []),
    [t, pageId, ctx?.products],
  );
  if (!t) return null;
  return (
    <div
      className="fixed inset-0 z-[110] bg-slate-900/60 backdrop-blur-sm flex flex-col p-3 sm:p-6 anim-fade"
      onClick={onClose}
    >
      <div
        className="mx-auto w-full max-w-6xl flex-1 min-h-0 bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-14 px-4 flex items-center gap-3 border-b border-slate-200 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="font-bold text-slate-900 truncate">{t.name}</p>
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">{t.cat}</span>
            </div>
            <p className="text-[11px] text-slate-500 truncate hidden sm:block">{t.tagline}</p>
          </div>
          <div className="flex-1" />
          <div className="inline-flex p-0.5 rounded-lg border border-slate-200">
            {[
              { id: 'desktop', icon: I.layout },
              { id: 'mobile', icon: I.smartphone },
            ].map((v) => (
              <button
                key={v.id}
                onClick={() => setVp(v.id)}
                title={v.id}
                className={cn(
                  'w-8 h-8 rounded-md flex items-center justify-center transition-colors',
                  vp === v.id ? 'bg-slate-900 text-white' : 'text-slate-500 hover:text-slate-900',
                )}
              >
                <v.icon size={14} />
              </button>
            ))}
          </div>
          <Button variant="primary" onClick={() => onUse(t)} disabled={current}>
            {current ? 'Current theme' : 'Use this theme'} {!current && <I.arrowRight size={13} />}
          </Button>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500"
          >
            <I.x size={16} />
          </button>
        </div>
        {/* page tabs */}
        <div className="flex items-center gap-1 px-3 h-11 border-b border-slate-100 shrink-0 overflow-x-auto scrollbar-none">
          <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 pr-1 shrink-0">
            Pages
          </span>
          {PREVIEW_PAGES.map((p) => (
            <button
              key={p.id}
              onClick={() => setPageId(p.id)}
              className={cn(
                'h-7 px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0',
                pageId === p.id ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100',
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div
          ref={scrollRef}
          className="flex-1 min-h-0 overflow-y-auto bg-slate-100 p-4 sm:p-6 flex justify-center"
        >
          {vp === 'mobile' ? (
            <div
              className="bg-white rounded-[36px] ring-8 ring-slate-900 overflow-hidden shadow-2xl h-fit"
              style={{ width: 390 }}
            >
              <ScaledStore
                key={`m-${pageId}`}
                storeTheme={t}
                sections={sections}
                ctx={ctx}
                designWidth={390}
                fullHeight
              />
            </div>
          ) : (
            <div className="bg-white rounded-lg overflow-hidden shadow-xl w-full max-w-[1180px] h-fit ring-1 ring-slate-200">
              <ScaledStore
                key={`d-${pageId}`}
                storeTheme={t}
                sections={sections}
                ctx={ctx}
                designWidth={1180}
                fullHeight
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── "Setting up your environment" loader (shown while applying) ──
function SetupEnvironment({ t }) {
  if (!t) return null;
  const accent = t.theme.schemes[3]?.bg || '#0f172a';
  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-100/90 backdrop-blur-sm anim-fade">
      <style>{`@keyframes sf-setup{0%{width:6%}30%{width:42%}65%{width:72%}100%{width:96%}}`}</style>
      <div className="w-[min(440px,90vw)] bg-white rounded-2xl border border-slate-200 shadow-2xl p-8 text-center">
        <div className="w-12 h-12 rounded-xl mx-auto flex items-center justify-center mb-4 bg-slate-900">
          <I.palette size={20} className="text-white" />
        </div>
        <h3 className="text-lg font-bold text-slate-900 tracking-tight">Setting up your environment</h3>
        <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">
          Preparing the <span className="font-semibold text-slate-700">{t.name}</span> theme in your builder…
        </p>
        <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden mt-6">
          <div
            className="h-full rounded-full"
            style={{ background: accent, animation: 'sf-setup 1.4s cubic-bezier(.4,0,.2,1) forwards' }}
          />
        </div>
        <p className="text-[11px] text-slate-400 italic mt-4">This will only take a moment…</p>
      </div>
    </div>
  );
}

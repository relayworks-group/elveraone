import { useMemo } from 'react';
import { I } from '@/components/ui/icon';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { useAuth } from '@/lib/auth';
import { useProducts, flattenProducts } from '@/lib/queries/product';
import { useCategories } from '@/lib/queries/category';
import { viewStoreUrl, storeHost } from '../lib/view-store-url';

// Overview tab — every metric reads from a real query. No fake analytics.
// Until we ship visit tracking, the analytics card states that plainly
// instead of showing rolling zeros against a chart.
export function OverviewTab({ settings, pages, workspace, onEditHome }) {
  const { currentWorkspace } = useAuth();
  const workspaceId = workspace?.id || currentWorkspace?.id;

  const productsQ = useProducts(workspaceId, { limit: 100 });
  const products = flattenProducts(productsQ);
  const categoriesQ = useCategories(workspaceId);
  const categoriesData = categoriesQ.data;
  const categories = useMemo(() => categoriesData || [], [categoriesData]);

  const stats = useMemo(() => {
    const totalBlocks = pages.reduce((sum, p) => sum + (p.blocks?.length || 0), 0);
    const livePages = pages.filter((p) => p.is_published).length;
    const activeProducts = products.filter((p) => p.is_active !== false).length;
    const homePage = pages.find((p) => p.page_type === 'home' && p.slug === '');
    return {
      livePages,
      draftPages: pages.length - livePages,
      totalBlocks,
      activeProducts,
      categories: categories.length,
      homeBlocks: homePage?.blocks?.length || 0,
      homeExists: !!homePage,
    };
  }, [pages, products, categories]);

  const storeUrl = viewStoreUrl({ settings, workspace });
  const domain = storeHost({ settings, workspace });

  const checklist = useMemo(() => buildChecklist({ settings, pages, stats }), [settings, pages, stats]);
  const completed = checklist.filter((c) => c.done).length;
  const percent = Math.round((completed / checklist.length) * 100);

  return (
    <>
      <StoreHeader
        settings={settings}
        domain={domain}
        stats={stats}
        storeUrl={storeUrl}
        onEditHome={onEditHome}
      />

      <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-3">
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-sm font-semibold text-slate-900">Setup progress</p>
              <p className="text-xs text-slate-500 mt-0.5">
                {completed} of {checklist.length} steps done · {percent}% complete
              </p>
            </div>
            <Badge tone={percent === 100 ? 'green' : 'amber'} size="md">
              {percent === 100 ? 'Ready to launch' : 'In progress'}
            </Badge>
          </div>
          <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden mb-5">
            <div
              className={cn(
                'h-full rounded-full transition-all',
                percent === 100 ? 'bg-emerald-500' : 'bg-slate-900',
              )}
              style={{ width: `${percent}%` }}
            />
          </div>
          <div className="space-y-2">
            {checklist.map((item) => (
              <div
                key={item.id}
                className={cn(
                  'flex items-start gap-3 p-3 rounded-lg border',
                  item.done ? 'border-slate-100 bg-slate-50/40' : 'border-slate-200 bg-white',
                )}
              >
                <div
                  className={cn(
                    'w-6 h-6 rounded-full shrink-0 flex items-center justify-center',
                    item.done ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-100 text-slate-400',
                  )}
                >
                  {item.done ? (
                    <I.check size={12} />
                  ) : (
                    <span className="w-1.5 h-1.5 rounded-full bg-current" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p
                    className={cn(
                      'text-sm font-medium',
                      item.done ? 'text-slate-500 line-through' : 'text-slate-900',
                    )}
                  >
                    {item.label}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">{item.hint}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <p className="text-sm font-semibold text-slate-900 mb-3">Content snapshot</p>
          <div className="grid grid-cols-2 gap-3">
            <SnapshotCell icon={I.file} label="Pages" value={pages.length} sub={`${stats.livePages} live`} />
            <SnapshotCell icon={I.layers} label="Blocks" value={stats.totalBlocks} sub="across all pages" />
            <SnapshotCell
              icon={I.pkg}
              label="Products"
              value={products.length}
              sub={`${stats.activeProducts} active`}
            />
            <SnapshotCell icon={I.tag} label="Categories" value={stats.categories} sub="defined" />
          </div>
          <div className="border-t border-slate-100 mt-4 pt-4">
            <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-2">Quick links</p>
            <div className="space-y-1.5">
              <QuickLink
                href={storeUrl}
                external
                icon={I.external}
                label="Open public storefront"
                hint={storeUrl || 'No domain configured yet'}
                disabled={!storeUrl}
              />
              <QuickLink
                onClick={onEditHome}
                icon={I.edit}
                label="Edit homepage"
                hint={
                  stats.homeExists
                    ? `${stats.homeBlocks} block${stats.homeBlocks === 1 ? '' : 's'}`
                    : 'Create the home page'
                }
              />
            </div>
          </div>
        </Card>
      </div>

      <Card className="p-5">
        <div className="flex items-start gap-3 p-4 -m-1 mb-4 rounded-lg bg-slate-50 border border-slate-100">
          <I.info size={14} className="shrink-0 mt-0.5 text-slate-500" />
          <div>
            <p className="text-sm font-medium text-slate-900">Analytics not enabled yet</p>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              Visit, revenue and traffic-source breakdowns will appear here once the storefront starts
              receiving real traffic. Connect Google Analytics or Meta Pixel from{' '}
              <span className="font-medium text-slate-700">Settings → Integrations</span> to start tracking.
            </p>
          </div>
        </div>

        <p className="text-sm font-semibold text-slate-900 mb-3">Pages by activity</p>
        {pages.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-400">
            No pages yet. Create your homepage to get started.
          </p>
        ) : (
          <div className="space-y-1">
            {pages.slice(0, 8).map((p) => (
              <div
                key={p.id}
                className="flex items-center gap-3 py-2 border-b border-slate-100 last:border-0"
              >
                <span className="font-mono text-[10px] text-slate-500 w-40 truncate">{pathOf(p)}</span>
                <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-slate-900 rounded-full"
                    style={{ width: `${Math.min(100, (p.blocks?.length || 0) * 12)}%` }}
                  />
                </div>
                <Badge tone={p.is_published ? 'green' : 'slate'} size="xs">
                  {p.is_published ? 'Live' : 'Draft'}
                </Badge>
                <span className="text-xs font-mono font-semibold text-slate-900 tabular-nums w-12 text-right">
                  {p.blocks?.length || 0}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </>
  );
}

function StoreHeader({ settings, domain, stats, storeUrl, onEditHome }) {
  const heroBg = settings?.global_heading_color
    ? `linear-gradient(135deg, ${settings.global_heading_color}, ${settings.global_heading_color}dd)`
    : 'linear-gradient(135deg, #2d1a0a 0%, #4a2615 100%)';

  return (
    <Card className="p-5 overflow-hidden">
      <div className="flex items-start gap-5 flex-wrap">
        <div className="rounded-xl border border-slate-200 overflow-hidden shrink-0" style={{ width: 220 }}>
          <div className="h-7 bg-slate-50 border-b border-slate-200 flex items-center gap-1.5 px-2">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-300" />
            <span className="w-1.5 h-1.5 rounded-full bg-amber-300" />
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-300" />
            <span className="text-[9px] font-mono text-slate-500 ml-1.5 truncate">{domain}</span>
          </div>
          <div className="aspect-[5/4] relative overflow-hidden" style={{ background: heroBg }}>
            <div className="absolute inset-0 stripe-bg opacity-20" />
            <div className="absolute inset-x-0 bottom-3 text-center text-white">
              <p className="text-[7px] font-mono uppercase tracking-[0.18em] opacity-70">
                {settings?.store_tagline || 'Your storefront'}
              </p>
              <p
                className="text-[12px] font-bold tracking-tight mt-0.5 truncate px-2"
                style={{ letterSpacing: '-0.02em' }}
              >
                {settings?.store_name || 'Untitled store'}
              </p>
            </div>
          </div>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <Badge tone={stats.livePages > 0 ? 'green' : 'slate'} size="md">
              <span
                className={cn(
                  'w-1.5 h-1.5 rounded-full',
                  stats.livePages > 0 ? 'bg-emerald-500 pulse-dot' : 'bg-slate-400',
                )}
              />
              {stats.livePages > 0 ? 'Live' : 'Not published'}
            </Badge>
            <span className="text-[10px] font-mono text-slate-400">
              {stats.livePages} live · {stats.draftPages} draft
            </span>
          </div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            {settings?.store_name || 'Untitled store'}
          </h2>
          <a
            href={storeUrl || undefined}
            target="_blank"
            rel="noreferrer noopener"
            className={cn(
              'inline-flex items-center gap-1.5 text-sm mt-1',
              storeUrl
                ? 'text-slate-700 hover:text-slate-900'
                : 'text-slate-400 cursor-not-allowed pointer-events-none',
            )}
          >
            {domain} <I.external size={12} />
          </a>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-5">
            <StoreKpi
              label="Pages"
              value={stats.livePages + stats.draftPages}
              sub={`${stats.livePages} live`}
            />
            <StoreKpi label="Blocks" value={stats.totalBlocks} sub="placed across pages" />
            <StoreKpi label="Products" value={stats.activeProducts} sub="active in catalogue" />
            <StoreKpi label="Categories" value={stats.categories} sub="defined" />
          </div>
        </div>

        <div className="flex flex-col gap-2 shrink-0 self-stretch">
          <Button onClick={onEditHome}>
            <I.edit size={13} /> Open editor
          </Button>
          <a
            href={storeUrl || undefined}
            target="_blank"
            rel="noreferrer noopener"
            className={cn(
              'inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg text-sm font-medium border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-300',
              !storeUrl && 'opacity-50 cursor-not-allowed pointer-events-none',
            )}
          >
            <I.external size={13} /> View store
          </a>
        </div>
      </div>
    </Card>
  );
}

function StoreKpi({ label, value, sub }) {
  return (
    <div>
      <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400">{label}</p>
      <p className="text-xl font-bold text-slate-900 tracking-tight tabular-nums mt-1">
        {typeof value === 'number' ? value.toLocaleString() : value}
      </p>
      <p className="text-[10px] mt-0.5 text-slate-500">{sub}</p>
    </div>
  );
}

function SnapshotCell({ icon: Icon, label, value, sub }) {
  return (
    <div className="p-3 rounded-lg border border-slate-100 bg-slate-50/40">
      <div className="flex items-center gap-2 text-slate-500 mb-1">
        <Icon size={12} />
        <p className="text-[10px] font-mono uppercase tracking-wider">{label}</p>
      </div>
      <p className="text-2xl font-bold text-slate-900 tracking-tight tabular-nums">
        {typeof value === 'number' ? value.toLocaleString() : value}
      </p>
      <p className="text-[10px] text-slate-500 mt-0.5">{sub}</p>
    </div>
  );
}

function QuickLink({ href, onClick, external, icon: Icon, label, hint, disabled }) {
  const className = cn(
    'flex items-center gap-2 px-2 py-1.5 rounded-md text-sm',
    disabled ? 'text-slate-400 cursor-not-allowed' : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900',
  );
  const content = (
    <>
      <Icon size={13} className="text-slate-400" />
      <span className="flex-1 truncate">{label}</span>
      <span className="text-[10px] font-mono text-slate-400 truncate max-w-[140px]">{hint}</span>
    </>
  );
  if (href && !disabled) {
    return (
      <a href={href} target={external ? '_blank' : undefined} rel="noreferrer noopener" className={className}>
        {content}
      </a>
    );
  }
  return (
    <button onClick={onClick} disabled={disabled} className={cn(className, 'w-full text-left')}>
      {content}
    </button>
  );
}

function pathOf(p) {
  if (p.page_type === 'home') return '/';
  if (p.page_type === 'cart') return '/cart';
  if (p.page_type === 'checkout') return '/checkout';
  if (p.page_type === 'custom') return `/${p.slug}`;
  if (p.page_type === 'category') return p.slug ? `/category/${p.slug}` : '/category';
  if (p.page_type === 'product') return p.slug ? `/product/${p.slug}` : '/product';
  return '/';
}

function buildChecklist({ settings, pages, stats }) {
  const hasIdentity = !!(settings?.store_name && settings?.store_name.trim().length > 0);
  const hasContact = !!(settings?.store_email || settings?.store_phone);
  const hasHome = stats.homeExists;
  const hasContent = stats.totalBlocks > 0;
  const hasCatalogue = stats.activeProducts > 0;
  const hasNav = Array.isArray(settings?.navigation_links) && settings.navigation_links.length > 0;
  const hasPayments = !!(
    settings?.payment_methods &&
    (settings.payment_methods.stripe_enabled ||
      settings.payment_methods.paypal_enabled ||
      settings.payment_methods.afterpay_enabled ||
      settings.payment_methods.apple_pay_enabled ||
      settings.payment_methods.google_pay_enabled)
  );
  const hasDomain = !!settings?.custom_domain;
  const hasPublished = pages.some((p) => p.is_published);

  return [
    {
      id: 'identity',
      label: 'Set your store name',
      hint: 'Identifies your store everywhere.',
      done: hasIdentity,
    },
    {
      id: 'contact',
      label: 'Add contact details',
      hint: 'Email or phone customers can reach you on.',
      done: hasContact,
    },
    { id: 'home', label: 'Build your home page', hint: 'Drop in a hero and a product grid.', done: hasHome },
    {
      id: 'content',
      label: 'Add at least one block',
      hint: 'A storefront needs content to render.',
      done: hasContent,
    },
    {
      id: 'catalogue',
      label: 'List at least one product',
      hint: 'Active products appear on the storefront.',
      done: hasCatalogue,
    },
    {
      id: 'nav',
      label: 'Set top-level navigation',
      hint: 'Visitors need a way to move around.',
      done: hasNav,
    },
    { id: 'pay', label: 'Enable a payment method', hint: 'Stripe, PayPal or Afterpay.', done: hasPayments },
    {
      id: 'domain',
      label: 'Connect a custom domain (optional)',
      hint: 'Point your domain at the storefront.',
      done: hasDomain,
    },
    {
      id: 'publish',
      label: 'Publish at least one page',
      hint: 'Switch the home page to Published.',
      done: hasPublished,
    },
  ];
}

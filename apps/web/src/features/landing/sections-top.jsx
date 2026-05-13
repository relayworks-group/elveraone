import { cn } from '@/lib/cn';
import { appUrl } from '@/lib/host';
import { Logo, Btn, Badge } from './atoms';
import { I } from './icons';
import { DashboardMock, StorefrontMock, POSCard, ReconcileCard } from './product-visuals';

export function Nav() {
  return (
    <nav className="sticky top-0 z-40 backdrop-blur-xl border-b bg-white/75 border-slate-200/60">
      <div className="max-w-7xl mx-auto px-6 md:px-10 h-16 flex items-center gap-8">
        <Logo size={30} />
        <div className="hidden lg:flex items-center gap-6 text-[13px] font-medium">
          {[
            { l: 'Product', href: '#modules' },
            { l: 'Features', href: '#features' },
            { l: 'Pricing', href: '#pricing' },
            { l: 'Customers', href: '#customers' },
            { l: 'Compare', href: '#compare' },
          ].map((item) => (
            <a key={item.l} href={item.href} className="hover:opacity-70 transition-opacity text-slate-700">
              {item.l}
            </a>
          ))}
        </div>
        <div className="flex-1" />
        <a
          href={appUrl('/login')}
          className="hidden md:inline-flex text-[13px] font-medium text-slate-700 hover:text-slate-900"
        >
          Sign in
        </a>
        <a href={appUrl('/register')}>
          <Btn size="sm" variant="primary" iconRight={<I.arrowRight size={13} />}>
            Start free trial
          </Btn>
        </a>
      </div>
    </nav>
  );
}

export function Hero() {
  return (
    <section className="relative overflow-hidden" id="top">
      <div className="absolute inset-0 grid-bg opacity-60 pointer-events-none" />
      <div
        className="absolute -top-32 left-1/2 -translate-x-1/2 w-[900px] h-[600px] rounded-full pointer-events-none opacity-30"
        style={{
          background: 'radial-gradient(closest-side, var(--accent), transparent 70%)',
          filter: 'blur(60px)',
        }}
      />

      <div className="relative max-w-7xl mx-auto px-6 md:px-10 pt-16 md:pt-20 pb-12">
        <div className="flex justify-center mb-7">
          <a
            href="#modules"
            className="inline-flex items-center gap-2 h-8 pl-1 pr-3 rounded-full text-[12px] font-medium hover:opacity-80 transition-opacity bg-white border border-slate-200/80 shadow-sm text-slate-700"
          >
            <Badge tone="accent" className="!h-6 !px-2">
              NEW
            </Badge>
            <span>ElveraOne Banking is live in Australia</span>
            <I.arrowRight size={12} />
          </a>
        </div>

        <h1
          className="text-center font-bold tracking-tight mx-auto max-w-5xl text-[44px] md:text-[72px] leading-[1.02] text-slate-900"
          style={{ letterSpacing: '-0.035em' }}
        >
          Accounting, POS, payroll and a storefront — <span className="accent-text">one tool</span>,{' '}
          <span className="italic font-medium">one bill</span>.
        </h1>

        <p className="text-center text-[17px] md:text-[19px] mt-6 max-w-2xl mx-auto leading-relaxed text-slate-600">
          ElveraOne replaces Xero, Square, MYOB and your Shopify checkout with one workspace built for modern
          Australian small business. Set up in 12 minutes — no migration anxiety.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 mt-8">
          <a href={appUrl('/register')}>
            <Btn size="lg" variant="primary" iconRight={<I.arrowRight size={14} />}>
              Start free 30-day trial
            </Btn>
          </a>
          <Btn size="lg" variant="outline" icon={<I.play size={13} />}>
            Watch 2-min product tour
          </Btn>
        </div>

        <p className="text-center text-[12px] mt-4 text-slate-500">
          No credit card · Cancel anytime · Free migration from Xero, MYOB or QuickBooks
        </p>

        <div className="mt-16 md:mt-20 relative">
          <div
            className="absolute -inset-x-10 -inset-y-6 -bottom-12 rounded-[40px] pointer-events-none opacity-50"
            style={{
              background: 'radial-gradient(closest-side at 30% 50%, var(--accent-soft), transparent 70%)',
            }}
          />

          <div className="relative grid grid-cols-1 lg:grid-cols-[1.45fr_1fr] gap-5 items-end">
            <div className="relative">
              <DashboardMock />
              <div className="hidden md:block absolute -bottom-5 -right-6 z-10">
                <ReconcileCard />
              </div>
            </div>
            <div className="relative">
              <StorefrontMock />
              <div className="hidden md:block absolute -top-7 -left-10 z-10">
                <POSCard />
              </div>
            </div>
          </div>

          <div className="mt-10 grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-3 text-[12px] font-mono uppercase tracking-wider text-slate-500">
            {[
              ['01', 'Live financials'],
              ['02', 'Real POS, real card rails'],
              ['03', 'Auto bank reconciliation'],
              ['04', 'Storefront in one click'],
            ].map(([n, l]) => (
              <div key={n} className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold bg-slate-900 text-white">
                  {n}
                </span>
                <span>{l}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function LogoCloud() {
  const brands = [
    { name: 'Northstar', sub: 'Goods Co.' },
    { name: 'Atlas', font: 'serif', style: 'italic' },
    { name: 'GREENLEAF', spacing: '0.18em' },
    { name: 'Mio', mark: '◆', sub: 'Studio' },
    { name: 'heritage', sub: '/pantry', font: 'mono' },
    { name: 'COASTAL', sub: 'COFFEE ROASTERS', stack: true },
    { name: 'Tide', mark: '~', font: 'display' },
    { name: 'PaperBird', spacing: '-0.02em', font: 'display' },
  ];

  return (
    <section className="py-12 md:py-16 border-y border-slate-200/70 bg-white">
      <div className="max-w-7xl mx-auto px-6 md:px-10">
        <p className="text-center text-[11px] font-mono uppercase tracking-[0.18em] mb-8 text-slate-500">
          Trusted by 12,400+ businesses · A$2.1B processed last year
        </p>
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-x-6 gap-y-8 items-center">
          {brands.map((b, i) => (
            <div key={i} className="text-center text-slate-500">
              {b.stack ? (
                <div>
                  <p className="text-[15px] font-bold tracking-[0.18em] leading-tight">{b.name}</p>
                  <p className="text-[8px] font-mono tracking-wider opacity-70 mt-0.5">{b.sub}</p>
                </div>
              ) : (
                <p
                  className={cn(
                    'text-[18px] font-bold tracking-tight inline-flex items-baseline gap-0.5',
                    b.font === 'serif' && 'font-display',
                    b.font === 'mono' && 'font-mono',
                    b.font === 'display' && 'font-display',
                  )}
                  style={{ letterSpacing: b.spacing, fontStyle: b.style }}
                >
                  {b.mark && <span className="text-[16px] mr-0.5">{b.mark}</span>}
                  {b.name}
                  {b.sub && <span className="text-[12px] opacity-70 font-normal">{b.sub}</span>}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

import { appUrl } from '@/lib/host';
import { Logo, Btn } from './atoms';
import { I } from './icons';
import { DashboardMock } from './product-visuals';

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
            { l: 'Compare', href: '#compare' },
          ].map((item) => (
            <a
              key={item.l}
              href={item.href}
              className="hover:opacity-70 transition-opacity flex items-center gap-1 text-slate-700"
            >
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

      <div className="relative max-w-7xl mx-auto px-6 md:px-10 pt-20 md:pt-28 pb-12">
        <h1
          className="text-center font-bold tracking-tight mx-auto max-w-5xl text-[40px] md:text-[64px] leading-[1.04] text-slate-900"
          style={{ letterSpacing: '-0.035em' }}
        >
          eCommerce, Accounting, POS and CRM. <span className="accent-text">One Tool.</span>{' '}
          <span className="italic font-medium">One Subscription.</span>
        </h1>

        <p className="text-center text-[17px] md:text-[19px] mt-6 max-w-2xl mx-auto leading-relaxed text-slate-600">
          No more clunky integrations. ElveraOne replaces Shopify, Xero, Square and MailChimp for one unified
          workspace built for modern Australian business.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 mt-8">
          <a href={appUrl('/register')}>
            <Btn size="lg" variant="primary" iconRight={<I.arrowRight size={14} />}>
              Start free 30-day trial
            </Btn>
          </a>
        </div>

        <p className="text-center text-[12px] mt-4 text-slate-500">No credit card · Cancel anytime</p>

        {/* Product visual: dashboard + copy beside it */}
        <div className="mt-16 md:mt-20 relative">
          <div
            className="absolute -inset-x-10 -inset-y-6 -bottom-12 rounded-[40px] pointer-events-none opacity-50"
            style={{
              background: 'radial-gradient(closest-side at 30% 50%, var(--accent-soft), transparent 70%)',
            }}
          />

          <div className="relative grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-10 lg:gap-14 items-center">
            <div className="relative">
              <DashboardMock />
            </div>

            <div className="max-w-md">
              <h2
                className="font-bold tracking-tight leading-[1.05] text-[30px] md:text-[38px] text-slate-900"
                style={{ letterSpacing: '-0.025em' }}
              >
                Your ElveraOne Dashboard.
                <br />
                <span className="accent-text">Your new source of truth.</span>
              </h2>
              <p className="text-[16px] md:text-[17px] leading-relaxed mt-5 text-slate-600">
                All of your data in realtime. No waiting hours for integrations to sync.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function LogoCloud() {
  return (
    <section className="py-10 md:py-12 border-y border-slate-200/70 bg-white">
      <div className="max-w-7xl mx-auto px-6 md:px-10">
        <p className="text-center text-[11px] font-mono uppercase tracking-[0.18em] text-slate-500">
          As seen in
        </p>
      </div>
    </section>
  );
}

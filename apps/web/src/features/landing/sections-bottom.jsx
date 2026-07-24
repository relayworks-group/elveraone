import { useState } from 'react';
import { appUrl } from '@/lib/host';
import { cn } from '@/lib/cn';
import { Section, Pill, Btn, Logo } from './atoms';
import { I } from './icons';

// PRICING
export function Pricing() {
  const [annual, setAnnual] = useState(true);
  const plans = [
    {
      name: 'Starter',
      price: annual ? 19 : 24,
      desc: 'For those who are just getting started.',
      includes: [
        'Unlimited invoices and quotes',
        'Up to 10 live products',
        'Online storefront',
        'Bank feeds from 47 AU banks',
        '1 user',
        'BAS + EOFY auto-prep',
        'Email support',
      ],
      cta: 'Start free trial',
      featured: false,
    },
    {
      name: 'Growth',
      price: annual ? 49 : 59,
      desc: 'For those looking to turbo-charge their business.',
      includes: [
        'Everything in Starter',
        'Up to 100 live products',
        '1 Point of Sale location',
        'STP-compliant payroll',
        'Up to 5 users',
        'Priority chat support',
      ],
      cta: 'Start free trial',
      featured: true,
    },
    {
      name: 'Scale',
      price: annual ? 119 : 139,
      desc: 'For serious businesses with complex needs.',
      includes: [
        'Everything in Growth',
        'Unlimited live products',
        'Unlimited Point of Sale locations',
        'Unlimited users',
        'Dedicated migration support',
      ],
      cta: 'Start free trial',
      featured: false,
    },
  ];

  return (
    <Section
      id="pricing"
      eyebrow="Pricing"
      title="A single bill for your backend."
      sub="Simple, transparent pricing so you can focus on running your business."
    >
      <div className="flex justify-center mb-10">
        <div className="inline-flex p-1 rounded-full border bg-slate-100 border-slate-200/70">
          <button
            onClick={() => setAnnual(false)}
            className={cn(
              'px-4 h-8 rounded-full text-[12px] font-semibold transition-colors',
              !annual ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600',
            )}
          >
            Monthly
          </button>
          <button
            onClick={() => setAnnual(true)}
            className={cn(
              'px-4 h-8 rounded-full text-[12px] font-semibold transition-colors inline-flex items-center gap-1.5',
              annual ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600',
            )}
          >
            Annual{' '}
            <span className="px-1.5 h-4 rounded text-[9px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-700">
              Save 20%
            </span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 max-w-6xl mx-auto">
        {plans.map((p) => (
          <div
            key={p.name}
            className={cn(
              'rounded-2xl border p-7 relative flex flex-col',
              p.featured
                ? 'border-transparent bg-slate-900 text-white card-shadow-lg'
                : 'bg-white border-slate-200/70 card-shadow',
            )}
          >
            {p.featured && (
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 h-6 rounded-full accent-bg text-white text-[11px] font-bold uppercase tracking-wider flex items-center">
                Most popular
              </div>
            )}
            <p
              className={cn(
                'text-[18px] font-bold tracking-tight',
                p.featured ? 'text-white' : 'text-slate-900',
              )}
            >
              {p.name}
            </p>
            <p
              className={cn(
                'text-[13px] mt-1 leading-snug',
                p.featured ? 'text-slate-400' : 'text-slate-500',
              )}
            >
              {p.desc}
            </p>
            <div className="mt-6 flex items-baseline gap-1.5">
              <span className={cn('text-[14px] font-mono', p.featured ? 'text-slate-400' : 'text-slate-400')}>
                A$
              </span>
              <span
                className={cn(
                  'text-[56px] font-bold tracking-tight leading-none',
                  p.featured ? 'text-white' : 'text-slate-900',
                )}
                style={{ letterSpacing: '-0.03em' }}
              >
                {p.price}
              </span>
              <span className={cn('text-[14px]', p.featured ? 'text-slate-400' : 'text-slate-500')}>/mo</span>
            </div>
            <p className={cn('text-[11px] mt-2', p.featured ? 'text-slate-500' : 'text-slate-400')}>
              billed {annual ? 'annually' : 'monthly'} · ex GST
            </p>

            <div className="my-6 h-px bg-current opacity-10" />
            <ul className="space-y-3 flex-1">
              {p.includes.map((b, i) => (
                <li key={i} className="flex items-start gap-2.5 text-[13px]">
                  <I.check size={14} className="shrink-0 mt-0.5 accent-text" />
                  <span className={p.featured ? 'text-slate-200' : 'text-slate-700'}>{b}</span>
                </li>
              ))}
            </ul>
            <div className="mt-7">
              <a href={appUrl('/register')}>
                <Btn
                  size="lg"
                  variant={p.featured ? 'white' : 'dark'}
                  className="w-full justify-center"
                  iconRight={<I.arrowRight size={13} />}
                >
                  {p.cta}
                </Btn>
              </a>
            </div>
          </div>
        ))}
      </div>
    </Section>
  );
}

// COMPARISON TABLE — ElveraOne vs category tools
export function Compare() {
  const cols = [
    { name: 'ElveraOne', sub: null },
    { name: 'eCommerce', sub: 'Shopify / BigCommerce / Salesforce' },
    { name: 'Accounting', sub: 'Xero / MYOB / QuickBooks' },
    { name: 'POS', sub: 'Square / Zeller / Tyro' },
    { name: 'CRM', sub: 'MailChimp / Klaviyo / HubSpot' },
  ];
  const rows = [
    ['Online storefront', true, true, false, false, false],
    ['Point-of-Sale', true, '+$129 per month', false, true, false],
    [
      'Invoices from online or Point-of-Sale recorded instantly to accounting records',
      true,
      false,
      false,
      false,
      false,
    ],
    ['Real-time inventory across all channels', true, false, false, false, false],
    ['Create sophisticated consumer journeys with Email and SMS', true, 'Add-on', false, false, true],
    ['Securely connect bank feeds for instant reconciliation', true, false, true, false, false],
    ['One-click BAS reporting to ATO', true, false, true, false, false],
    ['STP-compliant Australian payroll', true, false, '+$36 per month', false, false],
    ['A single source of truth. No exports. No clunky integrations.', true, false, false, false, false],
    ['Price per month*', '$59', '$149+', '$107+', '$40+', '$65+'],
  ];

  const renderCell = (val, isElvera) => {
    if (val === true) return <I.check size={16} className={isElvera ? 'accent-text' : 'text-emerald-600'} />;
    if (val === false) return <I.x size={14} className="text-slate-300" />;
    return (
      <span className={cn('text-[12px] font-medium', isElvera ? 'accent-text' : 'text-slate-600')}>
        {val}
      </span>
    );
  };

  return (
    <Section id="compare" title="Why make the switch?" sub="What used to take four tools, now takes one.">
      <div className="rounded-2xl border overflow-hidden overflow-x-auto bg-white border-slate-200/70 card-shadow">
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-100">
              <th className="text-left text-[11px] font-mono uppercase tracking-wider font-semibold px-5 py-4 text-slate-500">
                Capability
              </th>
              {cols.map((c, i) => (
                <th
                  key={c.name}
                  className={cn(
                    'text-left px-5 py-4 min-w-[130px] align-top',
                    i === 0 ? 'accent-text' : 'text-slate-700',
                  )}
                >
                  <span className="text-[13px] font-bold block">
                    {i === 0 ? (
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full accent-bg" /> {c.name}
                      </span>
                    ) : (
                      c.name
                    )}
                  </span>
                  {c.sub && (
                    <span className="text-[10px] font-normal leading-snug block mt-1 text-slate-400">
                      {c.sub}
                    </span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, ri) => (
              <tr key={ri} className="border-b last:border-0 border-slate-100">
                <td className="px-5 py-3.5 text-[13px] font-medium max-w-[320px] text-slate-800">{row[0]}</td>
                {[1, 2, 3, 4, 5].map((ci) => (
                  <td key={ci} className={cn('px-5 py-3.5', ci === 1 && 'bg-[var(--accent-soft)]/30')}>
                    {renderCell(row[ci], ci === 1)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-center text-[12px] mt-5 text-slate-500">
        *Based on mid-tier plan with monthly billing as at 6 July 2026.
      </p>
    </Section>
  );
}

// SECURITY
export function Security() {
  return (
    <section className="relative bg-slate-900 text-white">
      <div className="absolute inset-0 grid-bg opacity-30 pointer-events-none" />
      <div className="relative max-w-7xl mx-auto px-6 md:px-10 py-20 md:py-24">
        <div className="max-w-2xl mx-auto text-center">
          <div className="flex justify-center">
            <Pill tone="dark" className="mb-5">
              <I.shieldCheck size={11} /> Security
            </Pill>
          </div>
          <h2
            className="text-[34px] md:text-[44px] font-bold tracking-tight leading-[1.05] text-white"
            style={{ letterSpacing: '-0.025em' }}
          >
            Bank-grade security, by default.
          </h2>
          <p className="text-[16px] text-slate-400 leading-relaxed mt-5">
            All your data is encrypted at rest with AES-256, in transit with TLS 1.3, and segregated per
            workspace.
          </p>
        </div>
      </div>
    </section>
  );
}

// FAQ
export function FAQ() {
  const [open, setOpen] = useState(0);
  const items = [
    {
      q: 'What is ElveraOne and how does it work?',
      a: 'ElveraOne is an all-in-one eCommerce, Accounting, Point-of-Sale and CRM platform designed to bring all the services modern Australian businesses require into a single source of truth. With no more exporting or overnight syncs to get your systems to talk to each other, you can now make critical business decisions in real-time.',
    },
    {
      q: 'How much does ElveraOne cost?',
      a: 'Start with a free month trial — no credit card required. After that, plans begin at just $19 per month.',
    },
    {
      q: 'Can I migrate my existing data from Shopify or BigCommerce?',
      a: 'Yes, you can upload your existing customers and products from other platforms to make setup even easier. This can usually be done within 5 minutes.',
    },
    {
      q: 'How long does migration from Xero, MYOB or QuickBooks take?',
      a: 'Most migrations require a simple export from your existing platform, and then uploading into ElveraOne. This can usually be completed within 5 minutes.',
    },
    {
      q: 'Can I cancel or change my subscription?',
      a: 'Yes. ElveraOne can be cancelled at any time with no questions asked.',
    },
    {
      q: 'Is my bookkeeper or accountant locked out?',
      a: 'The opposite — simply add them to your workspace and they can assist you in keeping your books up-to-date.',
    },
    {
      q: 'What about hardware? Do I need to buy new POS terminals?',
      a: 'No. ElveraOne POS works on any device with an internet connection and a browser. You can use your existing card terminal.',
    },
    {
      q: 'Where is my data hosted? Can I export it?',
      a: 'All data is hosted in AWS Sydney with a hot failover in Melbourne. You can export everything — books, customers, products, transactions — to CSV or JSON at any time, in two clicks, without contacting support.',
    },
  ];
  return (
    <Section id="faq" eyebrow="Common questions" title="Answers to the questions founders ask first.">
      <div className="max-w-3xl mx-auto space-y-2">
        {items.map((it, i) => (
          <div
            key={i}
            className={cn(
              'rounded-xl border overflow-hidden transition-colors',
              open === i
                ? 'bg-white border-slate-300 card-shadow'
                : 'bg-white border-slate-200/70 hover:border-slate-300',
            )}
          >
            <button
              onClick={() => setOpen(open === i ? -1 : i)}
              className="w-full px-5 py-4 flex items-center gap-4 text-left"
            >
              <span className="text-[15px] font-semibold flex-1 text-slate-900">{it.q}</span>
              <span
                className={cn(
                  'w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-transform',
                  open === i ? 'accent-bg text-white rotate-180' : 'bg-slate-100 text-slate-600',
                )}
              >
                <I.chevDown size={13} />
              </span>
            </button>
            {open === i && (
              <div className="px-5 pb-5 -mt-1 text-[14px] leading-relaxed text-slate-600">{it.a}</div>
            )}
          </div>
        ))}
      </div>
      <p className="text-center text-[13px] mt-10 text-slate-500">
        Have a different question?{' '}
        <a href={appUrl('/register')} className="accent-text font-semibold">
          Talk to a real human →
        </a>
      </p>
    </Section>
  );
}

// FINAL CTA
export function FinalCTA() {
  return (
    <section className="relative overflow-hidden">
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(closest-side at 30% 30%, var(--accent), transparent 50%), radial-gradient(closest-side at 70% 70%, oklch(0.42 0.18 280), transparent 50%), #0f172a',
        }}
      />
      <div className="absolute inset-0 grid-bg opacity-20 mix-blend-overlay" />
      <div className="relative max-w-5xl mx-auto px-6 md:px-10 py-24 md:py-32 text-center">
        <Pill tone="dark" className="mb-6 !bg-white/[0.08] !border-white/15 !text-white">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 pulse-dot" /> Free month trial · no card
          required
        </Pill>
        <h2
          className="text-white text-[42px] md:text-[68px] font-bold tracking-tight leading-[1.02]"
          style={{ letterSpacing: '-0.035em' }}
        >
          Stop running on four tools.
          <br />
          <span className="opacity-70">Start running on one.</span>
        </h2>
        <p className="text-slate-300 text-[17px] md:text-[19px] mt-6 max-w-2xl mx-auto leading-relaxed">
          Try ElveraOne free for a month — no credit card required.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 mt-9">
          <a href={appUrl('/register')}>
            <Btn size="lg" variant="white" iconRight={<I.arrowRight size={14} />}>
              Start free trial
            </Btn>
          </a>
          <Btn size="lg" variant="outline-dark" icon={<I.calendar size={13} />}>
            Book a 20-min demo
          </Btn>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-6 mt-10 text-[12px] text-slate-400">
          <span className="flex items-center gap-1.5">
            <I.check size={12} className="text-emerald-400" /> No credit card
          </span>
          <span className="flex items-center gap-1.5">
            <I.check size={12} className="text-emerald-400" /> Cancel anytime
          </span>
          <span className="flex items-center gap-1.5">
            <I.check size={12} className="text-emerald-400" /> Australian support
          </span>
        </div>
      </div>
    </section>
  );
}

// FOOTER
export function Footer() {
  const cols = [
    {
      h: 'Product',
      items: [
        'Storefront',
        'Accounting',
        'Point of Sale',
        'Reconciliation',
        'CRM',
        'Reporting',
        'Mobile app',
        'API',
      ],
    },
    {
      h: 'Solutions',
      items: [
        'Hospitality',
        'Retail',
        'Services',
        'Wholesale',
        'Multi-location',
        'Online sellers',
        'Bookkeepers',
      ],
    },
    {
      h: 'Resources',
      items: ['Help center', 'Migration guide', 'Status', 'Changelog', 'Blog', 'Community', 'Brand kit'],
    },
    {
      h: 'Company',
      items: ['About', 'Careers · we’re hiring', 'Press', 'Contact', 'Partners', 'Affiliates'],
    },
  ];
  return (
    <footer className="bg-slate-950 text-slate-300">
      <div className="max-w-7xl mx-auto px-6 md:px-10 pt-20 pb-10">
        <div className="grid grid-cols-2 md:grid-cols-6 gap-8 mb-14">
          <div className="col-span-2">
            <Logo dark size={36} />
            <p className="text-slate-400 text-[14px] mt-4 leading-relaxed max-w-xs">
              The all-in-one operating system for modern small business. Built in Sydney.
            </p>
            <div className="flex gap-2 mt-5">
              {['Twitter', 'LinkedIn', 'YouTube', 'Instagram'].map((s) => (
                <a
                  key={s}
                  href="#"
                  className="w-9 h-9 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.06] flex items-center justify-center text-slate-300 text-[10px] font-mono uppercase tracking-wider"
                >
                  {s[0]}
                </a>
              ))}
            </div>
          </div>
          {cols.map((c) => (
            <div key={c.h}>
              <p className="text-white font-bold text-[13px] mb-4">{c.h}</p>
              <ul className="space-y-2.5">
                {c.items.map((i) => (
                  <li key={i}>
                    <a href="#" className="text-[13px] text-slate-400 hover:text-white transition-colors">
                      {i}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="pt-8 border-t border-white/[0.06] flex flex-col md:flex-row gap-4 md:items-center justify-between text-[12px] text-slate-500">
          <p>© 2026 LDMA Group Pty Limited, trading as ElveraOne</p>
          <div className="flex flex-wrap gap-5">
            <a href="#" className="hover:text-slate-300">
              Privacy
            </a>
            <a href="#" className="hover:text-slate-300">
              Terms
            </a>
            <a href="#" className="hover:text-slate-300">
              Acceptable use
            </a>
            <a href="#" className="hover:text-slate-300">
              Cookies
            </a>
            <a href="#" className="hover:text-slate-300">
              Sitemap
            </a>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-mono uppercase tracking-wider">
            <span className="flex items-center gap-1.5 text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 pulse-dot" /> All systems normal
            </span>
            <span>·</span>
            <span>v2026.07.13</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

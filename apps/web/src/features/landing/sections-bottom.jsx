import { useState } from 'react';
import { appUrl } from '@/lib/host';
import { cn } from '@/lib/cn';
import { Section, Pill, Btn, Logo } from './atoms';
import { I } from './icons';

export function Pricing() {
  const [annual, setAnnual] = useState(true);
  const plans = [
    {
      name: 'Starter',
      price: annual ? 19 : 24,
      tag: 'For solo operators',
      desc: 'Replace your invoicing tool and start clean.',
      includes: [
        'Unlimited invoices & quotes',
        'Bank feeds from 47 AU banks',
        '1 user · 1 location',
        'GST + BAS auto-prep',
        'Email support',
      ],
      cta: 'Start free trial',
      featured: false,
    },
    {
      name: 'Growth',
      price: annual ? 49 : 59,
      tag: 'Most popular',
      desc: 'Books, POS, inventory and a storefront — all in.',
      includes: [
        'Everything in Starter',
        'Point of sale (unlimited counters)',
        'Inventory + multi-location',
        'Storefront + custom domain',
        'STP-compliant payroll · 10 employees',
        'Up to 5 team members',
        'Priority chat support',
      ],
      cta: 'Start free trial',
      featured: true,
    },
    {
      name: 'Scale',
      price: annual ? 119 : 139,
      tag: 'Multi-location',
      desc: 'For 5+ employees, multiple shops, complex needs.',
      includes: [
        'Everything in Growth',
        'Unlimited payroll employees',
        'Unlimited team seats',
        'Multi-entity consolidation',
        'Approval workflows',
        'Dedicated migration concierge',
        'Phone + Slack Connect support',
      ],
      cta: 'Start free trial',
      featured: false,
    },
  ];

  return (
    <Section
      id="pricing"
      eyebrow="Pricing"
      title="One bill. Every product. No nickel-and-diming."
      sub="Pricing is per workspace, not per product. The same ElveraOne is included whether you sell coffee, do consulting, or run a chain of 14 stores."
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
            <div className="flex items-center justify-between">
              <p
                className={cn(
                  'text-[18px] font-bold tracking-tight',
                  p.featured ? 'text-white' : 'text-slate-900',
                )}
              >
                {p.name}
              </p>
              {!p.featured && (
                <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-1 rounded-md bg-slate-50 text-slate-500">
                  {p.tag}
                </span>
              )}
            </div>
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
              {p.includes.map((b) => (
                <li key={b} className="flex items-start gap-2.5 text-[13px]">
                  <I.check size={14} className="shrink-0 mt-0.5 accent-text" />
                  <span className={p.featured ? 'text-slate-200' : 'text-slate-700'}>{b}</span>
                </li>
              ))}
            </ul>
            <div className="mt-7">
              <a href={appUrl('/register')} className="block">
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

      <p className="text-center text-[13px] mt-8 text-slate-500">
        Card processing 1.4% + 0c · Payroll A$4/employee/month ·{' '}
        <a href="#" className="accent-text font-semibold">
          Full pricing details →
        </a>
      </p>
    </Section>
  );
}

export function Testimonial() {
  return (
    <Section
      id="customers"
      eyebrow="Customer story"
      title="“We replaced Xero, Square, Deputy and Shopify with one workspace.”"
      align="center"
    >
      <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] gap-8 lg:gap-12 items-stretch">
        <div className="rounded-3xl p-10 md:p-12 relative overflow-hidden flex flex-col justify-between bg-slate-900 text-white">
          <div className="absolute inset-0 grid-bg opacity-20 pointer-events-none" />
          <div className="relative">
            <span
              className="font-display text-[160px] leading-none text-white/15"
              style={{ marginLeft: '-12px' }}
            >
              “
            </span>
            <p
              className="text-[22px] md:text-[26px] font-medium leading-snug -mt-16 text-white"
              style={{ letterSpacing: '-0.015em' }}
            >
              The day we cut over was the first Monday in three years our books matched our till at lunchtime.
              We got two hours of our life back, every day.
            </p>
            <div className="flex items-center gap-3 mt-10">
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-amber-400 to-amber-700 flex items-center justify-center text-white font-bold text-[18px]">
                DR
              </div>
              <div>
                <p className="font-semibold text-[15px]">Dani Rouse</p>
                <p className="text-[12px] opacity-70">Founder &amp; Head Roaster · Northstar Goods</p>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="p-7 rounded-2xl border bg-white border-slate-200/70 card-shadow">
            <div className="grid grid-cols-2 gap-6">
              {[
                { v: '4 → 1', l: 'Tools consolidated', sub: 'Xero, Square, Deputy, Shopify' },
                { v: 'A$1,840', l: 'Saved per month', sub: 'on subscriptions alone' },
                { v: '38 min', l: 'Avg. monthly close', sub: 'down from 6 hours' },
                { v: '−$0', l: 'Migration cost', sub: 'concierge moved 3 yrs of data' },
              ].map((s) => (
                <div key={s.l}>
                  <p
                    className="text-[28px] font-bold tracking-tight leading-none text-slate-900"
                    style={{ letterSpacing: '-0.025em' }}
                  >
                    {s.v}
                  </p>
                  <p className="text-[12px] font-semibold mt-1.5 text-slate-700">{s.l}</p>
                  <p className="text-[11px] mt-0.5 text-slate-500">{s.sub}</p>
                </div>
              ))}
            </div>
          </div>

          {[
            {
              q: '"Reconciliation went from dread to done before standup."',
              n: 'Liam K.',
              r: 'Owner · Atlas Coffee Co.',
            },
            {
              q: '"Our bookkeeper actually thanked us for switching."',
              n: 'Priya S.',
              r: 'Founder · Heritage Pantry',
            },
          ].map((t) => (
            <div
              key={t.n}
              className="p-5 rounded-2xl border flex items-start gap-4 bg-white border-slate-200/70"
            >
              <div className="flex gap-0.5 mt-0.5 shrink-0">
                {[...Array(5)].map((_, j) => (
                  <I.star key={j} size={12} className="fill-amber-400 stroke-amber-400" />
                ))}
              </div>
              <div>
                <p className="text-[14px] font-medium leading-snug text-slate-800">{t.q}</p>
                <p className="text-[11px] mt-1 text-slate-500">
                  {t.n} · {t.r}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Section>
  );
}

export function Compare() {
  const rows = [
    ['Cloud accounting (double-entry, GST/BAS)', true, true, true, true],
    ['Built-in POS terminal', true, false, false, 'Add-on'],
    ['Real-time inventory across channels', true, 'Limited', 'Limited', false],
    ['Hosted online storefront included', true, false, false, false],
    ['STP-compliant Australian payroll', true, 'Add-on', true, 'Add-on'],
    ['Business bank account (no fees)', true, false, false, false],
    ['Card rate (in-person)', 'from 1.4%', '1.6%', '1.9%', '2.6%'],
    ['Free concierge migration', true, false, false, false],
    ['Same database, no nightly syncs', true, false, false, false],
  ];
  const cols = ['ElveraOne', 'Xero + Square', 'MYOB + Lightspeed', 'QuickBooks + Shopify'];

  const renderCell = (val, isOurs) => {
    if (val === true) return <I.check size={16} className={isOurs ? 'accent-text' : 'text-emerald-600'} />;
    if (val === false) return <I.minus size={16} className="text-slate-300" />;
    return (
      <span className={cn('text-[12px] font-medium', isOurs ? 'accent-text' : 'text-slate-600')}>{val}</span>
    );
  };

  return (
    <Section
      id="compare"
      eyebrow="Why teams are switching"
      title="What used to take four tools."
      sub="Side-by-side with the stack you're probably running today."
    >
      <div className="rounded-2xl border overflow-hidden bg-white border-slate-200/70 card-shadow">
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-100">
              <th className="text-left text-[11px] font-mono uppercase tracking-wider font-semibold px-5 py-4 text-slate-500">
                Capability
              </th>
              {cols.map((c, i) => (
                <th
                  key={c}
                  className={cn(
                    'text-left text-[13px] font-bold px-5 py-4 min-w-[140px]',
                    i === 0 ? 'accent-text' : 'text-slate-700',
                  )}
                >
                  {i === 0 ? (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full accent-bg" /> {c}
                    </span>
                  ) : (
                    c
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, ri) => (
              <tr key={ri} className="border-b last:border-0 border-slate-100">
                <td className="px-5 py-3.5 text-[13px] font-medium text-slate-800">{row[0]}</td>
                {[1, 2, 3, 4].map((ci) => (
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
        Comparisons based on published plan pricing as of May 2026. Tools may offer overlapping features in
        higher-tier or add-on plans.
      </p>
    </Section>
  );
}

export function Security() {
  const certs = [
    { name: 'SOC 2', detail: 'Type II audited', sub: 'Annually since 2022' },
    { name: 'ISO 27001', detail: 'Information security', sub: 'Certified · BSI' },
    { name: 'PCI DSS', detail: 'Level 1 service provider', sub: 'For card data' },
    { name: 'ATO compliant', detail: 'STP Phase 2 · GST · BAS', sub: 'Australian small business' },
    { name: 'GDPR', detail: 'Data residency in AU', sub: 'AWS Sydney + Melbourne' },
    {
      name: 'AFSL #524891',
      detail: 'Australian Financial Services',
      sub: 'LDMA GROUP PTY LIMITED trading as ElveraOne',
    },
  ];
  return (
    <section className="relative bg-slate-900 text-white">
      <div className="absolute inset-0 grid-bg opacity-30 pointer-events-none" />
      <div className="relative max-w-7xl mx-auto px-6 md:px-10 py-20 md:py-28">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.4fr] gap-12 lg:gap-16">
          <div>
            <Pill tone="dark" className="mb-5">
              <I.shieldCheck size={11} /> Security
            </Pill>
            <h2
              className="text-[34px] md:text-[44px] font-bold tracking-tight leading-[1.05] text-white"
              style={{ letterSpacing: '-0.025em' }}
            >
              Bank-grade security, by default.
            </h2>
            <p className="text-[16px] text-slate-400 leading-relaxed mt-5">
              Your books and your money sit in the same audited environment as the banks ElveraOne connects
              to. Encrypted at rest with AES-256, in transit with TLS 1.3, and segregated per workspace.
            </p>
            <div className="flex flex-wrap gap-2 mt-7">
              <Btn variant="outline-dark" iconRight={<I.arrowUpRight size={13} />}>
                Trust Center
              </Btn>
              <Btn variant="ghost-dark" iconRight={<I.download size={13} />}>
                SOC 2 report
              </Btn>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {certs.map((c) => (
              <div
                key={c.name}
                className="rounded-2xl p-5 bg-white/[0.03] border border-white/[0.08] hover:bg-white/[0.05] transition-colors"
              >
                <div className="w-10 h-10 rounded-lg bg-white/[0.05] border border-white/10 flex items-center justify-center mb-3">
                  <I.shieldCheck size={18} className="accent-text" />
                </div>
                <p className="text-[14px] font-bold text-white tracking-tight">{c.name}</p>
                <p className="text-[12px] text-slate-300 mt-1">{c.detail}</p>
                <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500 mt-2">{c.sub}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function FAQ() {
  const [open, setOpen] = useState(0);
  const items = [
    {
      q: 'How long does migration from Xero, MYOB or QuickBooks take?',
      a: "Most workspaces are migrated within 72 hours. Our concierge team handles the chart of accounts, customer and supplier records, opening balances, invoice history, and bank feeds. You'll review and sign off before we cut over. The service is free on Growth and Scale plans.",
    },
    {
      q: 'Can I use ElveraOne for just one part of my business (e.g. only POS)?',
      a: "Yes. Each module works standalone. Many customers start with POS or invoicing and graduate to the full stack over a few months. There's no penalty — you pay the same per-workspace price either way.",
    },
    {
      q: 'Is my bookkeeper or accountant locked out?',
      a: 'The opposite — ElveraOne was designed alongside 200+ Australian bookkeepers. Add them as a free advisor seat with full read/write access, audit trails, and a separate inbox for end-of-quarter handover. Many of them are now ElveraOne Certified Partners.',
    },
    {
      q: 'What about hardware? Do I need to buy new POS terminals?',
      a: "If you're already on Square, Tyro or Lightspeed, your terminals will work after a 5-minute pairing. We also sell first-party ElveraOne terminals starting at A$0 with a 24-month commitment, or A$229 outright.",
    },
    {
      q: 'Card rates — are they really 1.4%?',
      a: '1.4% + 0c is the in-person rate on Growth and Scale plans for domestic cards. Online and international rates differ. There are no monthly fees, terminal rental fees, or PCI surcharges. Full pricing is on the pricing page.',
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
        <a href="#" className="accent-text font-semibold">
          Talk to a real human →
        </a>
      </p>
    </Section>
  );
}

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
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 pulse-dot" /> 30-day free trial · no card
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
          Try ElveraOne free for 30 days. Bring your books with you — our team will move them for free.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 mt-9">
          <a href={appUrl('/register')}>
            <Btn size="lg" variant="white" iconRight={<I.arrowRight size={14} />}>
              Start free 30-day trial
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
            <I.check size={12} className="text-emerald-400" /> Free migration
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

export function Footer() {
  const cols = [
    {
      h: 'Product',
      items: ['Accounting', 'POS', 'Inventory', 'Payroll', 'Banking', 'Storefront', 'Mobile app', 'API'],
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
      items: [
        'Help center',
        'Migration guide',
        'Trust center',
        'Status',
        'Changelog',
        'Blog',
        'Community',
        'Brand kit',
      ],
    },
    {
      h: 'Company',
      items: ['About', 'Customers', 'Careers · we’re hiring', 'Press', 'Contact', 'Partners', 'Affiliates'],
    },
  ];
  return (
    <footer className="bg-slate-950 text-slate-300">
      <div className="max-w-7xl mx-auto px-6 md:px-10 pt-20 pb-10">
        <div className="grid grid-cols-2 md:grid-cols-6 gap-8 mb-14">
          <div className="col-span-2">
            <Logo dark size={36} />
            <p className="text-slate-400 text-[14px] mt-4 leading-relaxed max-w-xs">
              The all-in-one operating system for modern small business. Built in Sydney, used in 14
              countries.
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
          <p>© 2026 LDMA GROUP PTY LIMITED trading as ElveraOne · ABN 22 653 714 884</p>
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
            <span>v2026.05.12</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

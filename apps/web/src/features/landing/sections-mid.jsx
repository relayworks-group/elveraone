import { useState } from 'react';
import { cn } from '@/lib/cn';
import { Section, Card, Badge, Pill, Btn, Counter, fmt } from './atoms';
import { I } from './icons';

const MODULES = [
  {
    id: 'accounting',
    name: 'Accounting',
    desc: 'Double-entry books that close themselves. BAS, GST and end-of-financial-year are one click.',
    icon: I.file,
    stat: 'Reconciles 8x faster',
    tone: 'blue',
  },
  {
    id: 'pos',
    name: 'Point of sale',
    desc: 'iPad and counter terminals with offline mode, splits, tabs and tip prompts. Card rates from 1.4%.',
    icon: I.terminal,
    stat: '1.4% card rate',
    tone: 'purple',
  },
  {
    id: 'inventory',
    name: 'Inventory',
    desc: 'Multi-location stock, kits, barcodes and reorder points. Pulls from suppliers and pushes to your storefront.',
    icon: I.boxes,
    stat: 'Multi-location',
    tone: 'amber',
  },
  {
    id: 'payroll',
    name: 'Payroll',
    desc: 'STP-compliant Australian payroll. Award interpretation, super, leave and PAYG — all automated.',
    icon: I.banknote,
    stat: 'STP Phase 2',
    tone: 'emerald',
  },
  {
    id: 'banking',
    name: 'Banking',
    desc: 'A real business account with no fees, real-time payouts from ElveraOne POS, and feeds from every major bank.',
    icon: I.bank,
    stat: 'Real-time payouts',
    tone: 'cyan',
  },
  {
    id: 'storefront',
    name: 'Storefront',
    desc: 'A modern web store you can publish in a click. Hosted, SEO-ready, with inventory wired to POS.',
    icon: I.store,
    stat: '7-second deploy',
    tone: 'rose',
  },
];

const TONES = {
  blue: 'from-blue-500/15 to-blue-500/0 text-blue-600',
  purple: 'from-purple-500/15 to-purple-500/0 text-purple-600',
  amber: 'from-amber-500/15 to-amber-500/0 text-amber-600',
  emerald: 'from-emerald-500/15 to-emerald-500/0 text-emerald-600',
  cyan: 'from-cyan-500/15 to-cyan-500/0 text-cyan-600',
  rose: 'from-rose-500/15 to-rose-500/0 text-rose-600',
};

export function Modules() {
  return (
    <Section
      id="modules"
      eyebrow="Six products, one workspace"
      title="Replace your whole stack — without trading down."
      sub="Each ElveraOne module is best-in-class on its own. Together, they share one database, one set of customers, one reconciled set of books."
    >
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {MODULES.map((m, i) => {
          const Icon = m.icon;
          return (
            <Card key={m.id} hover className="p-6 relative overflow-hidden group cursor-pointer">
              <div
                className={cn(
                  'absolute -top-12 -right-12 w-40 h-40 rounded-full blur-2xl opacity-60 bg-gradient-to-br',
                  TONES[m.tone],
                )}
              />
              <div className="relative">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-11 h-11 rounded-xl flex items-center justify-center bg-slate-50 border border-slate-100">
                    <Icon size={20} className={TONES[m.tone].split(' ').pop()} />
                  </div>
                  <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-1 rounded-md bg-slate-50 text-slate-500">
                    0{i + 1} / 06
                  </span>
                </div>
                <h3 className="text-[20px] font-bold tracking-tight mb-2 text-slate-900">{m.name}</h3>
                <p className="text-[14px] leading-relaxed text-slate-600">{m.desc}</p>
                <div className="mt-5 pt-4 border-t flex items-center justify-between border-slate-100">
                  <span className="text-[12px] font-semibold text-slate-700">{m.stat}</span>
                  <span className="text-[12px] font-medium accent-text inline-flex items-center gap-1 group-hover:gap-1.5 transition-all">
                    Explore <I.arrowRight size={11} />
                  </span>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </Section>
  );
}

const FEATURES = [
  {
    eyebrow: 'Books that close themselves',
    title: 'Stop reconciling. Start reviewing.',
    body: 'ElveraOne categorises every transaction the moment it lands, matches receipts to invoices, and proposes journals you only need to approve. The average customer closes the month in 38 minutes — down from 6 hours.',
    bullets: [
      'Auto-match across 47 Australian bank feeds',
      'AI-suggested categorisation with 99.2% accuracy',
      'GST, BAS and EOFY ready in one click',
    ],
    visual: 'reconcile',
  },
  {
    eyebrow: 'The till and the books — finally the same place',
    title: 'Every sale, instantly on the P&L.',
    body: 'Ring a coffee on the iPad and the revenue line on your dashboard ticks up the same second. No exports, no nightly syncs, no "let me check with my bookkeeper".',
    bullets: [
      'Card present rates from 1.4% + 0c',
      'Offline mode with sync on reconnect',
      'Tip pools, splits, refunds and house accounts',
    ],
    visual: 'pos',
  },
  {
    eyebrow: 'A storefront wired to your stock',
    title: 'Publish a real online store in seven seconds.',
    body: 'Your products are already in ElveraOne. Toggle "Sell online" and you get a hosted, SEO-ready storefront on your own domain — inventory synced to POS, checkout powered by ElveraOne Banking.',
    bullets: [
      'Drag-to-arrange block editor',
      'Live inventory across counter, online and wholesale',
      'Built-in abandoned-cart and post-purchase emails',
    ],
    visual: 'storefront',
  },
];

export function Features() {
  return (
    <Section
      id="features"
      align="left"
      eyebrow="Deep-dives"
      title="The whole back office, deeply integrated."
      sub="Three things we obsess over so the rest of your day gets shorter."
    >
      <div className="space-y-20 md:space-y-28 mt-8">
        {FEATURES.map((f, i) => (
          <div
            key={f.title}
            className={cn(
              'grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-center',
              i % 2 === 1 && 'lg:[&>*:first-child]:order-2',
            )}
          >
            <div className="relative">
              <FeatureVisual kind={f.visual} />
            </div>
            <div className="max-w-lg">
              <p className="text-[12px] font-mono uppercase tracking-[0.18em] accent-text mb-3">
                {f.eyebrow}
              </p>
              <h3
                className="text-[32px] md:text-[40px] font-bold tracking-tight leading-[1.05] mb-5 text-slate-900"
                style={{ letterSpacing: '-0.025em' }}
              >
                {f.title}
              </h3>
              <p className="text-[16px] leading-relaxed mb-6 text-slate-600">{f.body}</p>
              <ul className="space-y-3">
                {f.bullets.map((b) => (
                  <li key={b} className="flex items-start gap-3">
                    <span className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 accent-bg text-white">
                      <I.check size={11} />
                    </span>
                    <span className="text-[14px] text-slate-700">{b}</span>
                  </li>
                ))}
              </ul>
              <a
                href="#"
                className="inline-flex items-center gap-1.5 mt-7 text-[13px] font-semibold accent-text hover:gap-2 transition-all"
              >
                Learn more <I.arrowRight size={13} />
              </a>
            </div>
          </div>
        ))}
      </div>
    </Section>
  );
}

function FeatureVisual({ kind }) {
  if (kind === 'reconcile') {
    return (
      <div className="relative">
        <Card className="p-5 overflow-hidden card-shadow-lg">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-[13px] font-bold text-slate-900">Bank reconciliation</p>
              <p className="text-[11px] text-slate-500">
                NAB Business · 47 transactions · last sync 2 min ago
              </p>
            </div>
            <Badge tone="accent">AI matched</Badge>
          </div>
          <div className="grid grid-cols-2 gap-3 mb-4 pb-4 border-b border-slate-100">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400">Matched</p>
              <p className="text-[24px] font-bold tracking-tight text-slate-900">42</p>
              <div className="h-1 bg-emerald-100 rounded-full overflow-hidden mt-1">
                <div className="h-full bg-emerald-500 rounded-full" style={{ width: '89%' }} />
              </div>
            </div>
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400">Needs review</p>
              <p className="text-[24px] font-bold tracking-tight text-slate-900">5</p>
              <div className="h-1 bg-amber-100 rounded-full overflow-hidden mt-1">
                <div className="h-full bg-amber-500 rounded-full" style={{ width: '11%' }} />
              </div>
            </div>
          </div>
          <div className="space-y-2">
            {[
              {
                d: '12 May',
                n: 'Stripe payout · settlement',
                a: 4210.0,
                m: 'matched',
                cat: 'Income · sales',
              },
              { d: '11 May', n: 'Officeworks · supplies', a: -128.4, m: 'review', cat: 'Office expenses?' },
              { d: '11 May', n: 'Adobe Creative Cloud', a: -98.99, m: 'matched', cat: 'Software subs' },
              { d: '10 May', n: 'Atlas Coffee · payment', a: 1240.0, m: 'matched', cat: 'INV-2031' },
              { d: '10 May', n: 'Energy Australia', a: -340.18, m: 'matched', cat: 'Utilities' },
            ].map((r) => (
              <div
                key={r.n}
                className={cn(
                  'flex items-center gap-3 px-3 py-2 rounded-lg',
                  r.m === 'review' ? 'bg-amber-50 border border-amber-100' : 'hover:bg-slate-50',
                )}
              >
                <span className="text-[10px] font-mono w-10 shrink-0 text-slate-400">{r.d}</span>
                <span
                  className={cn(
                    'w-1.5 h-1.5 rounded-full shrink-0',
                    r.m === 'matched' ? 'bg-emerald-500' : 'bg-amber-500',
                  )}
                />
                <div className="flex-1 min-w-0">
                  <p className="text-[12px] font-medium truncate text-slate-900">{r.n}</p>
                  <p className="text-[10px] text-slate-500">{r.cat}</p>
                </div>
                <span
                  className={cn(
                    'text-[12px] font-mono font-semibold tabular-nums',
                    r.a > 0 ? 'text-emerald-600' : 'text-slate-800',
                  )}
                >
                  {r.a > 0 ? '+' : ''}
                  {fmt.moneyFull(r.a).replace('$-', '−$')}
                </span>
              </div>
            ))}
          </div>
        </Card>
        <div className="absolute -bottom-6 -right-4 max-w-[240px] bg-slate-900 text-white rounded-xl p-3 card-shadow-lg hidden md:block">
          <div className="flex items-center gap-2 mb-1.5">
            <I.sparkle size={13} className="text-[var(--accent)]" />
            <p className="text-[11px] font-semibold">ElveraOne suggests</p>
          </div>
          <p className="text-[11px] text-slate-300 leading-relaxed">
            Officeworks usually goes to{' '}
            <span className="font-mono bg-white/10 px-1 rounded">6-1130 Stationery</span>. Apply?
          </p>
          <div className="flex gap-1.5 mt-2">
            <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500 text-white font-semibold">
              Yes, always
            </span>
            <span className="text-[10px] px-2 py-0.5 rounded bg-white/10 text-slate-300">Just once</span>
          </div>
        </div>
      </div>
    );
  }

  if (kind === 'pos') {
    const tiles = [
      { n: 'House blend', p: 18, c: '#6b3a1a' },
      { n: 'Cold brew', p: 8, c: '#1a3d2c' },
      { n: 'Latte', p: 6.5, c: '#d4a574' },
      { n: 'Espresso', p: 4.5, c: '#3d2415' },
      { n: 'Oat latte', p: 7, c: '#c1a47a' },
      { n: 'Drip', p: 5, c: '#2d1a0a' },
      { n: 'Pastry', p: 6, c: '#a87c52' },
      { n: 'Sourdough', p: 9, c: '#7a5a3a' },
      { n: 'Tote bag', p: 28, c: '#3a4a3a' },
    ];
    return (
      <div className="relative">
        <div className="rounded-3xl p-3 card-shadow-lg bg-slate-900">
          <div className="rounded-2xl overflow-hidden" style={{ background: '#0f172a' }}>
            <div className="px-4 py-3 flex items-center justify-between text-white">
              <div className="flex items-center gap-2">
                <I.store size={14} />
                <span className="text-[12px] font-semibold">Northstar · Counter 1</span>
              </div>
              <div className="flex items-center gap-3 text-[10px] font-mono text-slate-400">
                <span>14:32</span>
                <span className="flex items-center gap-1 text-emerald-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> Online
                </span>
                <span>👤 Maya</span>
              </div>
            </div>
            <div className="grid grid-cols-[1fr_240px] gap-0">
              <div className="p-3 grid grid-cols-3 gap-2" style={{ background: '#111827' }}>
                {tiles.map((p) => (
                  <div
                    key={p.n}
                    className="aspect-square rounded-lg overflow-hidden relative border border-white/5"
                    style={{ background: p.c }}
                  >
                    <div className="absolute inset-0 noise opacity-40" />
                    <div className="absolute inset-x-0 bottom-0 p-1.5 bg-gradient-to-t from-black/80 to-transparent text-white">
                      <p className="text-[10px] font-semibold leading-tight">{p.n}</p>
                      <p className="text-[9px] font-mono opacity-80">${p.p.toFixed(2)}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="bg-white p-3 flex flex-col" style={{ minHeight: 360 }}>
                <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-2">
                  Order #2287 · table 4
                </p>
                <div className="flex-1 space-y-1.5 text-[12px]">
                  {[
                    ['House blend ×2', 36],
                    ['Oat latte', 6.5],
                    ['Pastry', 6],
                  ].map(([n, p]) => (
                    <div
                      key={n}
                      className="flex justify-between text-slate-800 py-1 border-b border-slate-100"
                    >
                      <span>{n}</span>
                      <span className="font-mono font-semibold">${p.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
                <div className="space-y-1 text-[11px] py-2 border-t border-slate-200">
                  <div className="flex justify-between text-slate-500">
                    <span>Subtotal</span>
                    <span>$48.50</span>
                  </div>
                  <div className="flex justify-between text-slate-500">
                    <span>GST 10%</span>
                    <span>$4.41</span>
                  </div>
                  <div className="flex justify-between text-[14px] font-bold text-slate-900 pt-1">
                    <span>Total</span>
                    <span>$52.91</span>
                  </div>
                </div>
                <div className="h-10 rounded-lg bg-emerald-500 text-white text-[13px] font-bold flex items-center justify-center mt-2">
                  Charge $52.91
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="hidden md:block absolute -bottom-8 -left-8 w-[200px] bg-white rounded-lg p-3 card-shadow-lg font-mono text-[10px] text-slate-700 rotate-[-3deg]">
          <p className="text-center font-bold text-[12px] mb-1">NORTHSTAR</p>
          <p className="text-center text-[8px] text-slate-400 mb-2">12 may · 14:32 · #2287</p>
          <div className="space-y-0.5 border-y border-dashed border-slate-300 py-1.5">
            <div className="flex justify-between">
              <span>House blend ×2</span>
              <span>36.00</span>
            </div>
            <div className="flex justify-between">
              <span>Oat latte</span>
              <span>6.50</span>
            </div>
            <div className="flex justify-between">
              <span>Pastry</span>
              <span>6.00</span>
            </div>
          </div>
          <div className="flex justify-between font-bold mt-1.5 text-[11px]">
            <span>TOTAL</span>
            <span>$52.91</span>
          </div>
        </div>
      </div>
    );
  }

  // storefront
  return (
    <div className="relative">
      <Card className="p-0 overflow-hidden card-shadow-lg">
        <div className="h-9 px-3 flex items-center gap-2 border-b border-slate-100">
          <div className="flex gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-400/80" />
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
          </div>
          <div className="mx-2 flex-1 px-3 h-5 rounded text-[10px] font-mono flex items-center gap-1.5 bg-slate-100 text-slate-600">
            <I.lock size={9} /> northstar.shop / editor
          </div>
          <Badge tone="accent">Editor</Badge>
        </div>
        <div className="grid grid-cols-[180px_1fr]">
          <div className="p-3 border-r space-y-2 border-slate-100 bg-slate-50">
            <p className="text-[9px] font-mono uppercase tracking-wider text-slate-400">Blocks</p>
            {[
              ['Hero banner', I.sparkle, true],
              ['Product grid', I.boxes, true],
              ['Testimonial', I.star, false],
              ['Story / feature', I.file, false],
              ['Newsletter', I.users, false],
              ['Footer', I.layers, false],
            ].map(([n, Ic, active]) => (
              <div
                key={n}
                className={cn(
                  'h-7 px-2 rounded-md flex items-center gap-2 text-[11px]',
                  active ? 'bg-white border border-slate-200 text-slate-900' : 'text-slate-600',
                )}
              >
                <Ic size={11} />
                <span className="flex-1">{n}</span>
                {active && <I.check size={11} className="text-emerald-500" />}
              </div>
            ))}
          </div>
          <div className="relative" style={{ minHeight: 360 }}>
            <div
              className="h-[180px] relative overflow-hidden"
              style={{ background: 'linear-gradient(135deg, #c98a4b, #6b3a1a)' }}
            >
              <div className="absolute inset-0 noise opacity-50" />
              <div className="absolute inset-x-0 bottom-4 text-center text-white">
                <p className="text-[10px] font-mono uppercase tracking-[0.2em] opacity-80">New release</p>
                <p className="text-[24px] font-bold tracking-tight mt-1">Single-origin Ethiopia</p>
                <p className="text-[10px] opacity-80 mt-0.5">Light roast · floral · stone fruit</p>
              </div>
              <div className="absolute top-2 right-2 px-2 h-6 rounded-md bg-[var(--accent)] text-white text-[10px] font-semibold flex items-center gap-1">
                <I.sparkle size={10} /> Editing block
              </div>
            </div>
            <div className="p-4 grid grid-cols-3 gap-2">
              {[
                { n: 'House blend', p: '$18', s: 'In stock · 24' },
                { n: 'Cold brew', p: '$8', s: 'Low · 4 left' },
                { n: 'Latte cup', p: '$22', s: 'In stock · 38' },
              ].map((p) => (
                <div key={p.n}>
                  <div className="aspect-square rounded-lg relative overflow-hidden bg-slate-100">
                    <div className="absolute inset-0 noise opacity-30" />
                    <span className="absolute top-1.5 left-1.5 text-[8px] font-mono px-1 rounded bg-white/90 text-slate-700">
                      {p.s}
                    </span>
                  </div>
                  <p className="text-[10px] font-semibold mt-1 text-slate-900">{p.n}</p>
                  <p className="text-[9px] text-slate-500">{p.p}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Card>
      <div className="hidden md:block absolute -top-5 -right-6 max-w-[220px] bg-white rounded-xl p-3 card-shadow-lg">
        <div className="flex items-center gap-2 mb-1">
          <I.refresh size={13} className="accent-text" />
          <p className="text-[11px] font-semibold text-slate-900">Inventory linked</p>
        </div>
        <p className="text-[11px] text-slate-500 leading-relaxed">
          Sells out online? Counter knows. Restock in POS? Storefront updates.
        </p>
      </div>
    </div>
  );
}

export function MetricsStrip() {
  const metrics = [
    { l: 'Businesses', v: 12400, suffix: '+', sub: 'across AU, NZ and UK' },
    { l: 'Processed last year', v: 2.1, prefix: 'A$', suffix: 'B', decimals: 1, sub: 'card + bank rails' },
    { l: 'Avg. month-close time', v: 38, suffix: ' min', sub: 'down from 6 hours' },
    { l: 'Avg. customer NPS', v: 72, sub: '90-day rolling' },
  ];

  const ticker = [
    ['14:32', 'Sydney NSW', 'House blend ×2 + oat latte', '+$52.91'],
    ['14:31', 'Hawthorn VIC', 'Invoice INV-9182 paid', '+$2,840.00'],
    ['14:31', 'Auckland NZ', 'Card payment · table 12', '+$84.50'],
    ['14:30', 'Brisbane QLD', 'Online order #4421', '+$128.00'],
    ['14:30', 'Hobart TAS', 'Stripe payout · settlement', '+$4,210.00'],
    ['14:29', 'Perth WA', 'Refund processed #2270', '−$22.00'],
    ['14:29', 'Adelaide SA', 'Payrun · 12 employees', '−$34,920.00'],
    ['14:28', 'Melbourne VIC', 'Wholesale invoice paid', '+$8,440.00'],
  ];

  return (
    <section className="relative overflow-hidden border-y border-slate-200/70 bg-gradient-to-b from-white via-slate-50/60 to-white">
      <div className="absolute inset-0 dot-bg opacity-50 pointer-events-none" />
      <div className="relative max-w-7xl mx-auto px-6 md:px-10 py-20 md:py-24">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <Pill tone="accent" className="mb-4">
            Live network
          </Pill>
          <h2
            className="text-[34px] md:text-[44px] font-bold tracking-tight leading-[1.05] text-slate-900"
            style={{ letterSpacing: '-0.025em' }}
          >
            Built on a network that's already humming.
          </h2>
          <p className="text-[16px] md:text-[17px] leading-relaxed mt-4 text-slate-600">
            Numbers ticking up right now across the ElveraOne network.
          </p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 md:gap-3">
          {metrics.map((m) => (
            <div key={m.l} className="p-6 rounded-2xl border bg-white border-slate-200/70">
              <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-slate-400">{m.l}</p>
              <p
                className="text-[40px] md:text-[44px] font-bold tracking-tight mt-2 leading-none text-slate-900"
                style={{ letterSpacing: '-0.03em' }}
              >
                <Counter
                  value={m.v}
                  prefix={m.prefix || ''}
                  suffix={m.suffix || ''}
                  decimals={m.decimals || 0}
                />
              </p>
              <p className="text-[12px] mt-2 text-slate-500">{m.sub}</p>
            </div>
          ))}
        </div>

        <div className="mt-12 rounded-2xl border overflow-hidden bg-white border-slate-200/70">
          <div className="flex items-center gap-3 px-5 py-3 border-b border-slate-100">
            <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-600">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 pulse-dot" /> LIVE
            </span>
            <span className="text-[12px] text-slate-500">
              Anonymised transactions across the ElveraOne network
            </span>
          </div>
          <div className="overflow-hidden">
            <div className="ticker flex gap-8 py-4 whitespace-nowrap font-mono text-[12px]">
              {[...Array(2)].flatMap((_, dup) =>
                ticker.map((row, i) => (
                  <div key={`${dup}-${i}`} className="flex items-center gap-3 shrink-0">
                    <span className="text-slate-400">{row[0]}</span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-600">
                      {row[1]}
                    </span>
                    <span className="text-slate-700">{row[2]}</span>
                    <span
                      className={cn(
                        'font-bold tabular-nums',
                        row[3].startsWith('+') ? 'text-emerald-500' : 'text-red-500',
                      )}
                    >
                      {row[3]}
                    </span>
                    <span className="mx-2 text-slate-300">·</span>
                  </div>
                )),
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * Brand-logo tiles. `slug` is the simple-icons slug (looked up from
 * https://simpleicons.org). For brands that aren't in the kit (the AU
 * banks especially), `text` falls back to a stylized abbreviation on the
 * brand color.
 */
const INTEGRATIONS = [
  { n: 'Stripe', cat: 'Payments', slug: 'stripe', c: '#635bff' },
  { n: 'Square', cat: 'Hardware', slug: 'square', c: '#0a0a0a' },
  { n: 'Shopify', cat: 'Migration', slug: 'shopify', c: '#5e8e3e' },
  { n: 'Xero', cat: 'Import', slug: 'xero', c: '#13b5ea' },
  { n: 'Slack', cat: 'Comms', slug: 'slack', c: '#4a154b' },
  { n: 'NAB', cat: 'Bank feed', text: 'NAB', c: '#ed1c24' },
  { n: 'CBA', cat: 'Bank feed', text: 'CBA', c: '#ffcc00' },
  { n: 'ANZ', cat: 'Bank feed', text: 'ANZ', c: '#005baa' },
  { n: 'Wise', cat: 'FX', slug: 'wise', c: '#9fe870' },
  { n: 'PayPal', cat: 'Checkout', slug: 'paypal', c: '#003087' },
  { n: 'Klaviyo', cat: 'Email', slug: 'klaviyo', c: '#000000' },
  { n: 'Mailchimp', cat: 'Email', slug: 'mailchimp', c: '#ffe01b' },
  { n: 'Zapier', cat: 'Automation', slug: 'zapier', c: '#ff4a00' },
  { n: 'QuickBooks', cat: 'Import', slug: 'quickbooks', c: '#2ca01c' },
  { n: 'AfterPay', cat: 'BNPL', slug: 'afterpay', c: '#b2fce4' },
  { n: 'Linktree', cat: 'Social', slug: 'linktree', c: '#43e660' },
];

/** Some brand colors are light — switch the foreground glyph to black so it stays legible. */
const LIGHT_BG = new Set(['#ffcc00', '#ffe01b', '#9fe870', '#b2fce4', '#43e660']);

function IntegrationLogo({ it }) {
  // Some brands have been removed from simple-icons (Slack as of 2024, etc.)
  // — track image failure here so we can fall back to a text glyph instead
  // of showing a blank tile.
  const [imgFailed, setImgFailed] = useState(false);
  const fgColor = LIGHT_BG.has(it.c.toLowerCase()) ? '000000' : 'ffffff';
  const showImage = it.slug && !imgFailed;
  const fallbackText = it.text || it.n[0];

  return (
    <div
      className="w-10 h-10 rounded-lg flex items-center justify-center font-bold text-[14px] mb-2 shrink-0"
      style={{ background: it.c, color: `#${fgColor}` }}
    >
      {showImage ? (
        <img
          src={`https://cdn.simpleicons.org/${it.slug}/${fgColor}`}
          alt=""
          width={22}
          height={22}
          loading="lazy"
          onError={() => setImgFailed(true)}
          style={{ width: 22, height: 22 }}
        />
      ) : (
        <span style={{ letterSpacing: '0.02em' }}>{fallbackText}</span>
      )}
    </div>
  );
}

export function Integrations() {
  return (
    <Section
      id="integrations"
      eyebrow="200+ integrations"
      title="Works with everything you already use."
      sub="And we'll migrate the rest. Our concierge team moves your books, customers and history from Xero, MYOB or QuickBooks in under 72 hours — at no cost."
    >
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3">
        {INTEGRATIONS.map((it) => (
          <div
            key={it.n}
            className="aspect-square rounded-xl border flex flex-col items-center justify-center p-3 group hover:-translate-y-0.5 transition-all bg-white border-slate-200/70 hover:border-slate-300 card-shadow"
          >
            <IntegrationLogo it={it} />
            <p className="text-[12px] font-semibold tracking-tight text-slate-900">{it.n}</p>
            <p className="text-[9px] font-mono uppercase tracking-wider mt-0.5 text-slate-400">{it.cat}</p>
          </div>
        ))}
      </div>
      <div className="text-center mt-10">
        <Btn variant="outline" iconRight={<I.arrowRight size={13} />}>
          Browse all 200+ integrations
        </Btn>
      </div>
    </Section>
  );
}

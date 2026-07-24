import { cn } from '@/lib/cn';
import { Section, Card, Badge, fmt } from './atoms';
import { I } from './icons';

// MODULES — 6-tile grid of product surfaces
export function Modules() {
  const modules = [
    {
      id: 'storefront',
      name: 'Storefront',
      desc: 'Bring your brand to the forefront with hundreds of themes to choose. Products you’ve purchased ready to publish in seconds. Secure, fast checkout built for high-volume businesses.',
      icon: I.store,
      tone: 'rose',
    },
    {
      id: 'accounting',
      name: 'Accounting',
      desc: 'Accounting shouldn’t be an afterthought — it shouldn’t even be a thought. ElveraOne automatically raises invoices for each transaction made through your storefront or POS.',
      icon: I.file,
      tone: 'blue',
    },
    {
      id: 'pos',
      name: 'Point of Sale',
      desc: 'All your products, available instantly. Checkout with ease and email invoices on the spot. Use the web app on any internet-enabled device and accept card payments through your existing terminal — no need to purchase expensive equipment.',
      icon: I.terminal,
      tone: 'purple',
    },
    {
      id: 'crm',
      name: 'CRM',
      desc: 'Control all your consumer journeys from a single place. Delight your consumers with Email and SMS.',
      icon: I.users,
      tone: 'emerald',
    },
    {
      id: 'reconciliation',
      name: 'Reconciliation',
      desc: 'Feeds from every major Australian bank make reconciliation just a click away.',
      icon: I.refresh,
      tone: 'cyan',
    },
    {
      id: 'reporting',
      name: 'Reporting',
      desc: 'Powerful dashboards and reports to make the decisions that matter most, in real time.',
      icon: I.trend,
      tone: 'amber',
    },
  ];
  const tones = {
    blue: 'from-blue-500/15 to-blue-500/0 text-blue-600',
    purple: 'from-purple-500/15 to-purple-500/0 text-purple-600',
    amber: 'from-amber-500/15 to-amber-500/0 text-amber-600',
    emerald: 'from-emerald-500/15 to-emerald-500/0 text-emerald-600',
    cyan: 'from-cyan-500/15 to-cyan-500/0 text-cyan-600',
    rose: 'from-rose-500/15 to-rose-500/0 text-rose-600',
  };

  return (
    <Section id="modules" title="Each ElveraOne module is best-in-class. Together, it’s a game-changer.">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {modules.map((m, i) => (
          <Card key={m.id} hover className="p-6 relative overflow-hidden group">
            <div
              className={cn(
                'absolute -top-12 -right-12 w-40 h-40 rounded-full blur-2xl opacity-60 bg-gradient-to-br',
                tones[m.tone],
              )}
            />
            <div className="relative">
              <div className="flex items-center justify-between mb-4">
                <div className="w-11 h-11 rounded-xl flex items-center justify-center bg-slate-50 border border-slate-100">
                  <m.icon size={20} className={tones[m.tone].split(' ').pop()} />
                </div>
                <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-1 rounded-md bg-slate-50 text-slate-500">
                  0{i + 1} / 06
                </span>
              </div>
              <h3 className="text-[20px] font-bold tracking-tight mb-2 text-slate-900">{m.name}</h3>
              <p className="text-[14px] leading-relaxed text-slate-600">{m.desc}</p>
            </div>
          </Card>
        ))}
      </div>
    </Section>
  );
}

// FEATURE DEEP-DIVES — alternating image/copy rows
export function Features() {
  const features = [
    {
      eyebrow: 'Books that close themselves',
      title: 'Stop reconciling. Start reviewing.',
      body: 'ElveraOne categorises every transaction the moment it lands, matches receipts to invoices, and proposes journals you only need to approve.',
      bullets: [
        'Secure bank feeds available across 47 Australian banks',
        'AI-suggested categorisation with 99% accuracy',
        'BAS and EOFY ready in just a few clicks',
      ],
      visual: 'reconcile',
    },
    {
      eyebrow: 'The till and the books — finally the same place',
      title: 'Every sale, instantly on the P&L.',
      body: 'Make a sale online or in-store and it shows on the dashboard the same second. No exports, no nightly syncs, no error reports.',
      bullets: [
        'Profit & Loss is always kept up to date',
        'Live inventory across POS, online and wholesale',
        'Make business decisions in real-time',
      ],
      visual: 'pos',
    },
    {
      eyebrow: 'A storefront wired to your stock',
      title: 'Publish a real online store in seven seconds.',
      body: 'Your purchased products are already in ElveraOne. Simply set live to launch your hosted, SEO-ready storefront on your own domain.',
      bullets: [
        'Drag and drop storefront editor',
        'Hundreds of themes to choose from',
        'Checkout secured with TLS 1.3 encryption',
      ],
      visual: 'storefront',
    },
  ];

  return (
    <Section
      id="features"
      align="left"
      eyebrow="Deep-dives"
      title="The whole back office, one source of truth."
    >
      <div className="space-y-20 md:space-y-28 mt-8">
        {features.map((f, i) => (
          <div
            key={i}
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
                {f.bullets.map((b, j) => (
                  <li key={j} className="flex items-start gap-3">
                    <span className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 accent-bg text-white">
                      <I.check size={11} />
                    </span>
                    <span className="text-[14px] text-slate-700">{b}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ))}
      </div>
    </Section>
  );
}

// Feature visual variants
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
            ].map((r, i) => (
              <div
                key={i}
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
        {/* Floating AI suggestion bubble */}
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
    return (
      <div className="relative">
        {/* iPad-ish frame */}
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
              {/* Product tiles */}
              <div className="p-3 grid grid-cols-3 gap-2" style={{ background: '#111827' }}>
                {[
                  { n: 'House blend', p: 18, c: '#6b3a1a' },
                  { n: 'Cold brew', p: 8, c: '#1a3d2c' },
                  { n: 'Latte', p: 6.5, c: '#d4a574' },
                  { n: 'Espresso', p: 4.5, c: '#3d2415' },
                  { n: 'Oat latte', p: 7, c: '#c1a47a' },
                  { n: 'Drip', p: 5, c: '#2d1a0a' },
                  { n: 'Pastry', p: 6, c: '#a87c52' },
                  { n: 'Sourdough', p: 9, c: '#7a5a3a' },
                  { n: 'Tote bag', p: 28, c: '#3a4a3a' },
                ].map((p, i) => (
                  <div
                    key={i}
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
              {/* Cart */}
              <div className="bg-white p-3 flex flex-col" style={{ minHeight: 360 }}>
                <p className="text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-2">
                  Order #2287 · table 4
                </p>
                <div className="flex-1 space-y-1.5 text-[12px]">
                  {[
                    ['House blend ×2', 36],
                    ['Oat latte', 6.5],
                    ['Pastry', 6],
                  ].map(([n, p], i) => (
                    <div
                      key={i}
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
        {/* Receipt floating */}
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
          {/* Blocks sidebar */}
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
          {/* Preview */}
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
              ].map((p, i) => (
                <div key={i}>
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
      {/* Inventory link callout */}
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

// Brand logo lockups — single-tone glyphs rendered inline (no external image
// requests, CSP-safe). Each inherits the tile's text colour, so the row reads
// as one cohesive monochrome logo cloud that darkens on hover.

const NabLogo = () => (
  <span className="inline-flex items-center gap-1.5">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2l2.939 5.955 6.572.955-4.756 4.635 1.123 6.545L12 17.545l-5.878 3.09 1.123-6.545L2.489 8.91l6.572-.955z" />
    </svg>
    <span className="text-[19px] font-extrabold tracking-tight">nab</span>
  </span>
);

const CommBankLogo = () => (
  <span className="inline-flex items-center gap-1.5">
    <svg width="18" height="18" viewBox="0 0 100 100" fill="currentColor" aria-hidden="true">
      <polygon points="50,3 97,50 50,97 3,50" />
    </svg>
    <span className="text-[15px] font-bold tracking-tight">CommBank</span>
  </span>
);

const AnzLogo = () => <span className="text-[20px] font-extrabold tracking-tight">ANZ</span>;

const StripeLogo = () => <span className="text-[20px] font-bold lowercase tracking-tight">stripe</span>;

const PayPalLogo = () => <span className="text-[19px] font-extrabold italic tracking-tight">PayPal</span>;

const AfterpayLogo = () => (
  <span className="inline-flex items-center gap-1 text-[17px] font-bold tracking-tight">
    <span className="inline-flex items-center justify-center w-4 h-4 rounded-full border border-current text-[10px] font-black">
      ›
    </span>
    Afterpay
  </span>
);

// INTEGRATIONS GRID — banks + payments only
export function Integrations() {
  const integrations = [
    { n: 'NAB', cat: 'Bank feed', logo: <NabLogo /> },
    { n: 'CommBank', cat: 'Bank feed', logo: <CommBankLogo /> },
    { n: 'ANZ', cat: 'Bank feed', logo: <AnzLogo /> },
    { n: 'Stripe', cat: 'Payments', logo: <StripeLogo /> },
    { n: 'PayPal', cat: 'Checkout', logo: <PayPalLogo /> },
    { n: 'Afterpay', cat: 'BNPL', logo: <AfterpayLogo /> },
  ];
  return (
    <Section
      id="integrations"
      eyebrow="Integrations"
      title="Works with everything you already use."
      sub="And replaces those you no longer need."
    >
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 max-w-4xl mx-auto">
        {integrations.map((it) => (
          <div
            key={it.n}
            className="aspect-square rounded-xl border flex flex-col items-center justify-center gap-3 p-3 group hover:-translate-y-0.5 transition-all bg-white border-slate-200/70 hover:border-slate-300 card-shadow"
          >
            <div
              className="h-7 flex items-center justify-center text-slate-500 group-hover:text-slate-900 transition-colors"
              title={it.n}
            >
              {it.logo}
            </div>
            <p className="text-[9px] font-mono uppercase tracking-wider text-slate-400">{it.cat}</p>
          </div>
        ))}
      </div>
    </Section>
  );
}

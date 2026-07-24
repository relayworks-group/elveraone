import { cn } from '@/lib/cn';
import { I } from './icons';
import { Sparkline, Badge } from './atoms';

// Product surface mocks — used in the hero + feature deep-dives. These look
// like real Elvera screens but are lighter-weight (not interactive).

// === Dashboard mock — left panel of hero ===
export function DashboardMock({ scale = 1, dark = false }) {
  const tone = dark
    ? {
        panel: 'bg-[#0a0d12] border-white/[0.08]',
        card: 'bg-white/[0.03] border-white/[0.06]',
        text: 'text-slate-100',
        sub: 'text-slate-400',
        mute: 'text-slate-500',
        chip: 'bg-white/[0.05] text-slate-300 border border-white/10',
        divider: 'border-white/[0.06]',
      }
    : {
        panel: 'bg-white border-slate-200',
        card: 'bg-white border-slate-200/70',
        text: 'text-slate-900',
        sub: 'text-slate-500',
        mute: 'text-slate-400',
        chip: 'bg-slate-100 text-slate-700',
        divider: 'border-slate-100',
      };

  return (
    <div
      className={cn('rounded-2xl border overflow-hidden', tone.panel)}
      style={{ transform: `scale(${scale})`, transformOrigin: 'top left' }}
    >
      {/* Window chrome */}
      <div className={cn('h-9 px-3 flex items-center gap-2 border-b', tone.divider)}>
        <div className="flex gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-red-400/80" />
          <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
        </div>
        <div className={cn('mx-auto px-3 h-5 rounded text-[10px] font-mono flex items-center', tone.chip)}>
          app.elveraone.com / dashboard
        </div>
      </div>

      <div className="flex" style={{ minHeight: 380 }}>
        {/* Sidebar */}
        <div
          className={cn(
            'w-[170px] border-r p-3 flex flex-col gap-3 shrink-0',
            tone.divider,
            dark ? 'bg-[#080a0f]' : 'bg-slate-50/60',
          )}
        >
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-md overflow-hidden">
              <img src="/elvera-logo.png" className="w-full h-full object-cover" alt="" />
            </span>
            <div>
              <p className={cn('text-[11px] font-bold leading-none', tone.text)}>Northstar</p>
              <p className={cn('text-[9px] mt-0.5', tone.mute)}>Trial · 23 days</p>
            </div>
          </div>
          <div className="space-y-0.5">
            {[
              ['Dashboard', I.layers, true],
              ['Orders', I.cart, false, '4'],
              ['Invoices', I.file, false],
              ['Inventory', I.boxes, false],
              ['Banking', I.bank, false, '47'],
              ['Payroll', I.banknote, false],
              ['Storefront', I.store, false],
            ].map(([l, Ic, active, badge]) => (
              <div
                key={l}
                className={cn(
                  'h-7 px-2 rounded-md flex items-center gap-2 text-[11px]',
                  active
                    ? dark
                      ? 'bg-white/[0.08] text-white'
                      : 'bg-slate-900 text-white'
                    : dark
                      ? 'text-slate-400'
                      : 'text-slate-600',
                )}
              >
                <Ic size={12} />
                <span className="flex-1">{l}</span>
                {badge && (
                  <span
                    className={cn(
                      'text-[9px] px-1 rounded',
                      active
                        ? 'bg-white/20 text-white'
                        : dark
                          ? 'bg-white/10 text-slate-300'
                          : 'bg-slate-200 text-slate-600',
                    )}
                  >
                    {badge}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Main */}
        <div className="flex-1 p-4 flex flex-col gap-3 min-w-0">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              <p className={cn('text-[10px]', tone.mute)}>Good afternoon, Jordan</p>
              <p className={cn('text-[15px] font-bold tracking-tight', tone.text)}>Dashboard</p>
            </div>
            <div className="flex items-center gap-1.5">
              <div className={cn('h-6 px-2 rounded-md text-[10px] flex items-center gap-1', tone.chip)}>
                Last 30 days <I.chevDown size={9} />
              </div>
              <div className="h-6 px-2 rounded-md text-[10px] flex items-center gap-1 bg-[var(--accent)] text-white font-medium">
                <I.plus size={10} /> New
              </div>
            </div>
          </div>

          {/* Stat strip */}
          <div className="grid grid-cols-4 gap-2">
            {[
              {
                l: 'Revenue',
                v: '$84,210',
                d: '+12.4%',
                c: '#10b981',
                s: [3, 4, 3, 5, 4, 6, 5, 7, 6, 8, 7, 9],
              },
              {
                l: 'Expenses',
                v: '$32,480',
                d: '−3.1%',
                c: '#f59e0b',
                s: [5, 4, 5, 3, 4, 3, 4, 3, 3, 2, 3, 2],
              },
              {
                l: 'Net profit',
                v: '$51,730',
                d: '+18.2%',
                c: 'var(--accent)',
                s: [2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 8, 9],
              },
              {
                l: 'Outstanding',
                v: '$20,280',
                d: '14 inv.',
                c: '#8b5cf6',
                s: [8, 7, 8, 7, 6, 7, 6, 5, 6, 5, 5, 4],
              },
            ].map((s, i) => (
              <div key={i} className={cn('p-2.5 rounded-lg border', tone.card)}>
                <p className={cn('text-[8px] font-bold uppercase tracking-wider', tone.mute)}>{s.l}</p>
                <p className={cn('text-[14px] font-bold tracking-tight mt-0.5', tone.text)}>{s.v}</p>
                <div className="flex items-center justify-between mt-1">
                  <span className="text-[9px] text-emerald-500 font-medium">{s.d}</span>
                  <Sparkline points={s.s} color={s.c} width={36} height={16} strokeWidth={1.2} />
                </div>
              </div>
            ))}
          </div>

          {/* Chart card */}
          <div className={cn('p-3 rounded-lg border flex-1', tone.card)}>
            <div className="flex items-center justify-between mb-2">
              <div>
                <p className={cn('text-[11px] font-semibold', tone.text)}>Revenue vs Expenses</p>
                <p className={cn('text-[9px]', tone.mute)}>Last 12 months</p>
              </div>
              <div className="flex items-center gap-2 text-[9px]">
                <span className="flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-sm" style={{ background: 'var(--accent)' }} />
                  <span className={tone.sub}>Revenue</span>
                </span>
                <span className="flex items-center gap-1">
                  <span className={cn('w-1.5 h-1.5 rounded-sm', dark ? 'bg-slate-600' : 'bg-slate-300')} />
                  <span className={tone.sub}>Expenses</span>
                </span>
              </div>
            </div>
            <div className="flex items-end gap-1.5" style={{ height: 90 }}>
              {[
                [42, 18],
                [38, 16],
                [45, 22],
                [51, 21],
                [49, 20],
                [58, 24],
                [62, 28],
                [55, 23],
                [71, 30],
                [68, 28],
                [79, 32],
                [84, 35],
              ].map(([a, b], i) => (
                <div key={i} className="flex-1 flex items-end gap-0.5 h-full">
                  <div
                    className="flex-1 rounded-t"
                    style={{ height: `${a}%`, background: 'var(--accent)' }}
                  />
                  <div
                    className={cn('flex-1 rounded-t', dark ? 'bg-slate-700' : 'bg-slate-300')}
                    style={{ height: `${b}%` }}
                  />
                </div>
              ))}
            </div>
            <div className={cn('flex gap-1.5 mt-1 text-[8px] font-mono', tone.mute)}>
              {['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'].map((m, i) => (
                <div key={i} className="flex-1 text-center">
                  {m}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// === Storefront preview — phone-ish surface ===
export function StorefrontMock({ dark = false }) {
  return (
    <div
      className={cn(
        'rounded-[28px] border overflow-hidden card-shadow-lg',
        dark ? 'bg-[#0a0d12] border-white/[0.08]' : 'bg-white border-slate-200',
      )}
    >
      <div
        className={cn(
          'h-9 px-3 flex items-center gap-2 border-b',
          dark ? 'border-white/[0.06]' : 'border-slate-100',
        )}
      >
        <div className="flex gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-red-400/80" />
          <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
        </div>
        <div
          className={cn(
            'flex-1 mx-2 px-3 h-5 rounded text-[10px] font-mono flex items-center gap-1.5',
            dark ? 'bg-white/[0.05] text-slate-300' : 'bg-slate-100 text-slate-600',
          )}
        >
          <I.lock size={8} /> northstar.shop
        </div>
        <div
          className={cn(
            'text-[9px] px-1.5 py-0.5 rounded font-mono',
            dark ? 'bg-white/[0.05] text-slate-400' : 'bg-emerald-50 text-emerald-700',
          )}
        >
          ● LIVE
        </div>
      </div>

      <div
        className={cn(
          'px-5 py-4 flex items-center justify-between border-b',
          dark ? 'border-white/[0.06]' : 'border-slate-100',
        )}
      >
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-md bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center text-white text-[11px] font-bold">
            N
          </div>
          <div>
            <p className={cn('text-[13px] font-bold tracking-tight', dark ? 'text-white' : 'text-slate-900')}>
              Northstar Goods
            </p>
            <p className={cn('text-[9px]', dark ? 'text-slate-500' : 'text-slate-400')}>est. 2021 · Sydney</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {['Shop', 'Brews', 'Stories', 'Cart'].map((l, i) => (
            <span
              key={l}
              className={cn(
                'text-[10px] font-medium',
                i === 3
                  ? dark
                    ? 'text-white'
                    : 'text-slate-900'
                  : dark
                    ? 'text-slate-400'
                    : 'text-slate-500',
              )}
            >
              {l}
              {i === 3 && ' (2)'}
            </span>
          ))}
        </div>
      </div>

      <div className="px-5 pt-5 pb-3 flex items-center justify-between">
        <div className="max-w-[200px]">
          <p
            className={cn(
              'text-[10px] font-mono uppercase tracking-wider mb-1',
              dark ? 'text-amber-400' : 'text-amber-700',
            )}
          >
            New release
          </p>
          <p
            className={cn(
              'text-[18px] font-bold tracking-tight leading-tight',
              dark ? 'text-white' : 'text-slate-900',
            )}
          >
            Single-origin Ethiopia, light-roast.
          </p>
          <div className="flex items-center gap-2 mt-2">
            <span
              className={cn(
                'h-7 px-3 rounded-full text-[10px] font-semibold flex items-center',
                dark ? 'bg-white text-slate-900' : 'bg-slate-900 text-white',
              )}
            >
              Shop now
            </span>
            <span className={cn('text-[10px]', dark ? 'text-slate-400' : 'text-slate-500')}>from $24</span>
          </div>
        </div>
        <div
          className="w-[120px] h-[100px] rounded-xl overflow-hidden relative"
          style={{ background: 'linear-gradient(135deg, #c98a4b, #6b3a1a)' }}
        >
          <div className="absolute inset-0 noise opacity-60" />
          <div className="absolute bottom-1 right-2 text-[8px] font-mono text-white/70">
            250g · whole bean
          </div>
        </div>
      </div>

      <div className="px-5 pb-5">
        <div className="flex items-center justify-between mb-2">
          <p className={cn('text-[11px] font-bold tracking-tight', dark ? 'text-white' : 'text-slate-900')}>
            Best sellers
          </p>
          <span className={cn('text-[10px]', dark ? 'text-slate-500' : 'text-slate-400')}>View all →</span>
        </div>
        <div className="grid grid-cols-3 gap-2.5">
          {[
            { n: 'House blend', p: '$18', c: 'linear-gradient(135deg,#3d2415,#6b3a1a)' },
            { n: 'Cold brew', p: '$8', c: 'linear-gradient(135deg,#1a3d2c,#0f1f17)' },
            { n: 'Latte cup', p: '$22', c: 'linear-gradient(135deg,#f5e6d3,#d4a574)' },
          ].map((p, i) => (
            <div key={i}>
              <div className="aspect-square rounded-lg relative overflow-hidden" style={{ background: p.c }}>
                <div className="absolute inset-0 noise opacity-40" />
                <span
                  className={cn(
                    'absolute top-1.5 left-1.5 text-[8px] font-mono px-1 rounded',
                    dark ? 'bg-white/20 text-white' : 'bg-white/90 text-slate-700',
                  )}
                >
                  {i === 0 ? '★ 4.9' : i === 1 ? 'NEW' : '−10%'}
                </span>
              </div>
              <p
                className={cn(
                  'text-[10px] font-semibold mt-1.5 leading-tight',
                  dark ? 'text-white' : 'text-slate-900',
                )}
              >
                {p.n}
              </p>
              <p className={cn('text-[9px]', dark ? 'text-slate-400' : 'text-slate-500')}>{p.p}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// === Compact invoice card — floats over hero composition ===
export function InvoiceCard({ className = '' }) {
  return (
    <div
      className={cn('rounded-xl bg-white border border-slate-200 p-3.5 w-[260px] card-shadow-lg', className)}
    >
      <div className="flex items-center justify-between mb-2">
        <span className="text-[10px] font-mono text-slate-400">INV-2031</span>
        <Badge tone="green">Paid</Badge>
      </div>
      <p className="text-[12px] font-semibold text-slate-900">Atlas Coffee Co.</p>
      <p className="text-[10px] text-slate-500 mb-2.5">Due 12 May · paid today</p>
      <div className="flex items-end justify-between">
        <div>
          <p className="text-[9px] text-slate-400 uppercase tracking-wider font-bold">Total</p>
          <p className="text-[20px] font-bold text-slate-900 tracking-tight leading-none">$1,240.00</p>
        </div>
        <div className="text-emerald-600 flex items-center gap-1 text-[11px] font-semibold">
          <I.checkCircle size={13} /> Stripe
        </div>
      </div>
    </div>
  );
}

// === POS terminal card ===
export function POSCard({ className = '' }) {
  return (
    <div className={cn('rounded-xl bg-slate-900 text-white p-3.5 w-[240px] card-shadow-lg', className)}>
      <div className="flex items-center justify-between mb-2">
        <span className="text-[10px] font-mono text-slate-400">POS · Counter 1</span>
        <span className="flex items-center gap-1 text-[10px] text-emerald-400">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 pulse-dot" /> Live
        </span>
      </div>
      <p className="text-[10px] text-slate-400 uppercase tracking-wider font-bold mb-0.5">Order #2287</p>
      <div className="space-y-1 text-[11px] py-1.5 border-y border-white/10 my-1.5">
        <div className="flex justify-between">
          <span className="text-slate-300">House blend ×2</span>
          <span>$36</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-300">Oat latte</span>
          <span>$6.50</span>
        </div>
      </div>
      <div className="flex items-end justify-between mt-1.5">
        <div>
          <p className="text-[9px] text-slate-400 uppercase tracking-wider font-bold">Total</p>
          <p className="text-[20px] font-bold tracking-tight leading-none">$42.50</p>
        </div>
        <div className="h-7 px-3 rounded-md bg-emerald-500 text-[10px] font-semibold flex items-center">
          Charge
        </div>
      </div>
    </div>
  );
}

// === Reconcile feed card ===
export function ReconcileCard({ className = '' }) {
  return (
    <div
      className={cn('rounded-xl bg-white border border-slate-200 p-3.5 w-[280px] card-shadow-lg', className)}
    >
      <div className="flex items-center justify-between mb-2.5">
        <p className="text-[11px] font-bold text-slate-900">Bank feed · NAB</p>
        <Badge tone="amber">47 to match</Badge>
      </div>
      <div className="space-y-1.5">
        {[
          ['Stripe payout', '+$4,210.00', 'matched'],
          ['Officeworks', '−$128.40', 'unmatched'],
          ['Adobe CC', '−$98.99', 'matched'],
        ].map(([n, a, s], i) => (
          <div key={i} className="flex items-center gap-2 text-[11px]">
            <span
              className={cn('w-1.5 h-1.5 rounded-full', s === 'matched' ? 'bg-emerald-500' : 'bg-amber-500')}
            />
            <span className="flex-1 text-slate-700 truncate">{n}</span>
            <span
              className={cn(
                'font-mono font-semibold',
                a.startsWith('+') ? 'text-emerald-600' : 'text-slate-700',
              )}
            >
              {a}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

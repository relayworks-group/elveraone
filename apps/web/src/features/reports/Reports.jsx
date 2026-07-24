import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { PageShell } from '@/components/ui/page-shell';
import { I } from '@/components/ui/icon';
import { fmt } from '@/lib/fmt';
import { cn } from '@/lib/cn';
import { useAuth } from '@/lib/auth';
import { useProfitAndLoss, useBas, useCashFlow } from '@/lib/queries/report';
import { rangeWindow } from './ReportShell';
import { useFavorites } from './useFavorites';

// Report library catalogue — id, route, name, blurb, icon, group.
// Order matches the prototype's groupings.
const REPORT_LIBRARY = [
  {
    id: 'trial-balance',
    route: '/reports/trial-balance',
    name: 'Trial balance',
    desc: 'Every account with its debits, credits and balance for the period.',
    icon: 'layers',
    group: 'Finance',
  },
  {
    id: 'balance-sheet',
    route: '/reports/balance-sheet',
    name: 'Balance sheet',
    desc: 'Assets, liabilities and equity at a point in time.',
    icon: 'pie',
    group: 'Finance',
  },
  {
    id: 'profit-and-loss',
    route: '/reports/profit-and-loss',
    name: 'Profit & loss',
    desc: 'Income, cost of sales and operating expenses.',
    icon: 'trend',
    group: 'Finance',
  },
  {
    id: 'cash-flow',
    route: '/reports/cash-flow',
    name: 'Cash flow',
    desc: 'Money in and out by category — sales, invoices, expenses, payroll.',
    icon: 'banknote',
    group: 'Finance',
  },
  {
    id: 'bas',
    route: '/reports/bas',
    name: 'BAS summary',
    desc: 'GST collected, GST paid and PAYG withheld for the quarter.',
    icon: 'receipt',
    group: 'Tax',
  },
];

const GROUPS = ['Finance', 'Tax'];

export function Reports() {
  const navigate = useNavigate();
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;
  const { faves, toggle, isFav } = useFavorites();

  // Headline KPIs — pulled from live data.
  // P&L this quarter → revenue + net profit.
  // Cash flow this quarter → net change in cash.
  // BAS this quarter → net GST.
  const qFilter = useMemo(() => rangeWindow('this_quarter'), []);
  const pl = useProfitAndLoss(workspaceId, qFilter);
  const cf = useCashFlow(workspaceId, qFilter);
  const bas = useBas(workspaceId, qFilter);

  const headline = useMemo(() => {
    const revenue = pl.data?.totals?.revenue ?? 0;
    const netProfit = pl.data?.net_profit ?? 0;
    const netCash = cf.data?.totals?.net ?? 0;
    const netGst = bas.data?._gated ? null : (bas.data?.net_gst ?? 0);
    return { revenue, netProfit, netCash, netGst };
  }, [pl.data, cf.data, bas.data]);

  return (
    <PageShell
      title="Reports"
      subtitle="Sales, finance and tax analytics. Every figure drills down to the journal entries behind it."
      actions={
        <Button variant="outline" disabled title="Coming soon">
          <I.calendar size={14} /> Schedule
        </Button>
      }
    >
      <HeadlineKpis headline={headline} loading={pl.isLoading} />

      {faves.length > 0 ? (
        <div className="mt-5">
          <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
            <I.star size={12} className="text-amber-400" style={{ fill: 'currentColor' }} />
            Favourites
          </p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {faves
              .map((id) => REPORT_LIBRARY.find((r) => r.id === id))
              .filter(Boolean)
              .map((r) => (
                <ReportCard
                  key={r.id}
                  report={r}
                  faved
                  onOpen={() => navigate(r.route)}
                  onToggleFave={() => toggle(r.id)}
                />
              ))}
          </div>
        </div>
      ) : null}

      {GROUPS.map((group) => {
        const items = REPORT_LIBRARY.filter((r) => r.group === group);
        if (items.length === 0) return null;
        return (
          <div key={group} className="mt-5">
            <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-2">{group}</p>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {items.map((r) => (
                <ReportCard
                  key={r.id}
                  report={r}
                  faved={isFav(r.id)}
                  onOpen={() => navigate(r.route)}
                  onToggleFave={() => toggle(r.id)}
                />
              ))}
            </div>
          </div>
        );
      })}
    </PageShell>
  );
}

function HeadlineKpis({ headline, loading }) {
  const cards = [
    {
      label: 'Revenue · this quarter',
      value: loading ? '—' : fmt.money(headline.revenue),
      icon: I.trend,
      tone: 'bg-slate-100 text-slate-700',
    },
    {
      label: 'Net profit · this quarter',
      value: loading ? '—' : fmt.money(headline.netProfit),
      icon: I.wallet,
      tone: headline.netProfit >= 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600',
    },
    {
      label: 'Net cash · this quarter',
      value: loading ? '—' : fmt.money(headline.netCash),
      icon: I.banknote,
      tone: 'bg-sky-50 text-sky-600',
    },
    {
      label: 'Net GST · this quarter',
      value: headline.netGst == null ? 'Not GST-registered' : loading ? '—' : fmt.money(headline.netGst),
      icon: I.receipt,
      tone: 'bg-amber-50 text-amber-600',
    },
  ];
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {cards.map((c) => (
        <Card key={c.label} className="p-4">
          <div className="flex items-center justify-between mb-1">
            <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-500">{c.label}</p>
            <div className={cn('w-9 h-9 rounded-lg flex items-center justify-center', c.tone)}>
              <c.icon size={18} />
            </div>
          </div>
          <p className="text-[22px] font-bold text-slate-900 leading-none tracking-tight tabular-nums">
            {c.value}
          </p>
        </Card>
      ))}
    </div>
  );
}

// Report card — matches the prototype: tone-coloured icon tile (dark
// on hover), title, blurb, favourite star top-right (visible on hover
// when not pinned), arrow-right CTA.
function ReportCard({ report, faved, onOpen, onToggleFave }) {
  const Ic = I[report.icon] || I.file;
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group/rc text-left bg-white rounded-xl border border-slate-200 p-4 hover:border-slate-300 hover:shadow-[0_2px_12px_rgba(15,23,42,0.06)] transition-all relative"
    >
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-lg bg-slate-100 group-hover/rc:bg-slate-900 group-hover/rc:text-white text-slate-600 flex items-center justify-center transition-colors shrink-0">
          <Ic size={18} />
        </div>
        <div className="flex-1 min-w-0 pr-6">
          <p className="text-sm font-bold text-slate-900">{report.name}</p>
          <p className="text-xs text-slate-500 mt-0.5 leading-snug">{report.desc}</p>
        </div>
      </div>
      <span
        role="button"
        tabIndex={-1}
        onClick={(e) => {
          e.stopPropagation();
          onToggleFave?.();
        }}
        className={cn(
          'absolute top-3 right-3 w-7 h-7 rounded-lg flex items-center justify-center transition-colors',
          faved
            ? 'text-amber-500'
            : 'text-slate-300 hover:text-slate-500 opacity-0 group-hover/rc:opacity-100',
        )}
      >
        <I.star size={14} style={{ fill: faved ? 'currentColor' : 'none' }} />
      </span>
      <div className="flex items-center gap-1.5 mt-3 text-[11px] font-medium text-slate-400 group-hover/rc:text-slate-700 transition-colors">
        View report <I.arrowRight size={12} className="group-hover/rc:translate-x-0.5 transition-transform" />
      </div>
    </button>
  );
}

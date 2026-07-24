import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageShell } from '@/components/ui/page-shell';
import { I } from '@/components/ui/icon';
import { fmt } from '@/lib/fmt';
import { cn } from '@/lib/cn';
import { useAuth } from '@/lib/auth';
import { useBalanceSheet } from '@/lib/queries/report';
import { toCSV, downloadCSV } from '@/lib/csv';
import { ReportSection, ReportContextBar, BasisToggle, Kpi } from './ReportShell';
import { useFavorites } from './useFavorites';
import { AccountDrilldownModal } from './AccountDrilldownModal';
import { Donut, chartPalette } from './Charts';

const REPORT_ID = 'balance-sheet';

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function BalanceSheetPage() {
  const navigate = useNavigate();
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;
  const { isFav, toggle } = useFavorites();

  const [asOf, setAsOf] = useState(todayIso());
  const [basis, setBasis] = useState('accrual');
  const [drilldown, setDrilldown] = useState(null);

  const filters = useMemo(() => ({ asOf, basis }), [asOf, basis]);
  const q = useBalanceSheet(workspaceId, filters);
  const d = q.data;

  const onExport = () => {
    if (!d) return;
    const rows = [
      ...d.assets.map((a) => ({ section: 'Assets', ...a })),
      ...d.liabilities.map((a) => ({ section: 'Liabilities', ...a })),
      ...d.equity.map((a) => ({ section: 'Equity', ...a })),
      {
        section: 'Equity',
        code: '',
        name: 'Current Year Earnings',
        balance: d.current_year_earnings,
      },
    ];
    const csv = toCSV(rows, [
      { label: 'Section', key: 'section' },
      { label: 'Code', key: 'code' },
      { label: 'Name', key: 'name' },
      { label: 'Balance', key: 'balance' },
    ]);
    downloadCSV(`balance-sheet-${d.as_of}.csv`, csv);
  };

  return (
    <PageShell
      title="Balance Sheet"
      subtitle="Assets, liabilities and equity at a point in time."
      actions={
        <>
          <div className="inline-flex items-center gap-2 h-10">
            <Label className="text-xs text-slate-500 mb-0">As of</Label>
            <Input type="date" value={asOf} onChange={(e) => setAsOf(e.target.value)} className="h-10 w-40" />
          </div>
          <BasisToggle value={basis} onChange={setBasis} />
          <Button variant="outline" onClick={onExport} disabled={!d}>
            <I.download size={14} /> Export
          </Button>
        </>
      }
    >
      <ReportContextBar
        onBack={() => navigate('/reports')}
        range="ytd"
        rangeNote={`as of ${asOf}`}
        favorited={isFav(REPORT_ID)}
        onToggleFave={() => toggle(REPORT_ID)}
      />

      {q.isLoading ? (
        <Card className="p-16 text-center text-slate-400 text-sm mt-4">Loading…</Card>
      ) : !d ? null : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 mt-4">
            <Kpi label="Total assets" value={fmt.money(d.totals.assets)} Icon={I.layers} tone="sky" />
            <Kpi
              label="Total liabilities"
              value={fmt.money(d.totals.liabilities)}
              Icon={I.alertTri}
              tone="amber"
            />
            <Kpi label="Total equity" value={fmt.money(d.totals.equity)} Icon={I.wallet} tone="emerald" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 mt-3">
            <Section
              title="Assets"
              tone="bg-sky-50 text-sky-700"
              accounts={d.assets}
              total={d.totals.assets}
              onDrilldown={setDrilldown}
            />
            <div className="space-y-3">
              <Section
                title="Liabilities"
                tone="bg-amber-50 text-amber-700"
                accounts={d.liabilities}
                total={d.totals.liabilities}
                onDrilldown={setDrilldown}
              />
              <Section
                title="Equity"
                tone="bg-emerald-50 text-emerald-700"
                accounts={d.equity}
                total={d.totals.equity}
                extraRow={{
                  code: '',
                  name: 'Current Year Earnings',
                  balance: d.current_year_earnings,
                }}
                onDrilldown={setDrilldown}
              />
            </div>
          </div>

          <ReportSection title="Composition" sub="What you own vs what you owe" className="mt-3">
            <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-4 items-center">
              <Donut
                height={220}
                formatCenter={() => fmt.money(d.totals.assets)}
                segments={[
                  {
                    name: 'Assets',
                    value: Math.abs(d.totals.assets),
                    color: chartPalette.sky,
                  },
                  {
                    name: 'Liabilities',
                    value: Math.abs(d.totals.liabilities),
                    color: chartPalette.amber,
                  },
                  {
                    name: 'Equity',
                    value: Math.abs(d.totals.equity),
                    color: chartPalette.emerald,
                  },
                ]}
              />
              <div className="space-y-2">
                <CompositionRow color={chartPalette.sky} label="Assets" value={d.totals.assets} />
                <CompositionRow color={chartPalette.amber} label="Liabilities" value={d.totals.liabilities} />
                <CompositionRow
                  color={chartPalette.emerald}
                  label="Equity (incl. CYE)"
                  value={d.totals.equity}
                />
              </div>
            </div>
          </ReportSection>

          <Card
            className={cn(
              'p-4 mt-3 flex items-center justify-between',
              d.balanced ? 'bg-emerald-50 border-emerald-200' : 'bg-rose-50 border-rose-200',
            )}
          >
            <div className="flex items-center gap-2">
              {d.balanced ? (
                <I.check size={16} className="text-emerald-600" />
              ) : (
                <I.alertTri size={16} className="text-rose-600" />
              )}
              <p className="text-sm font-semibold text-slate-900">Assets = Liabilities + Equity</p>
            </div>
            <p className="font-mono text-sm tabular-nums text-slate-900">
              {fmt.moneyFull(d.totals.assets)} = {fmt.moneyFull(d.totals.liabilities)} +{' '}
              {fmt.moneyFull(d.totals.equity)}
            </p>
          </Card>
        </>
      )}

      <AccountDrilldownModal
        open={!!drilldown}
        onClose={() => setDrilldown(null)}
        workspaceId={workspaceId}
        account_id={drilldown?.id}
        account_code={drilldown?.code}
        to={asOf}
      />
    </PageShell>
  );
}

function Section({ title, tone, accounts, total, extraRow, onDrilldown }) {
  return (
    <ReportSection
      title={
        <span className="flex items-center gap-2">
          <span
            className={cn(
              'inline-flex items-center text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded',
              tone,
            )}
          >
            {title}
          </span>
        </span>
      }
      action={
        <p className="font-mono tabular-nums text-sm font-bold text-slate-900">{fmt.moneyFull(total)}</p>
      }
    >
      <table className="w-full text-sm -mx-1">
        <tbody className="divide-y divide-slate-100">
          {accounts.length === 0 && !extraRow ? (
            <tr>
              <td className="px-3 py-6 text-center text-xs text-slate-400">Nothing posted yet.</td>
            </tr>
          ) : null}
          {accounts.map((a) => (
            <tr
              key={a.account_id}
              onClick={() => onDrilldown?.({ id: a.account_id, code: a.code })}
              className="cursor-pointer hover:bg-slate-50/60"
            >
              <td className="px-3 py-2 text-xs">
                <span className="font-mono text-slate-400 mr-2">{a.code}</span>
                <span className="text-slate-700">{a.name}</span>
              </td>
              <td className="px-3 py-2 text-right font-mono tabular-nums text-sm text-slate-900 whitespace-nowrap">
                {fmt.moneyFull(a.balance)}
              </td>
            </tr>
          ))}
          {extraRow ? (
            <tr className="bg-slate-50/40">
              <td className="px-3 py-2 text-xs italic text-slate-600">{extraRow.name}</td>
              <td className="px-3 py-2 text-right font-mono tabular-nums text-sm text-slate-900">
                {fmt.moneyFull(extraRow.balance)}
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </ReportSection>
  );
}

function CompositionRow({ color, label, value }) {
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: color }} />
      <span className="text-slate-700 flex-1">{label}</span>
      <span className="font-mono font-semibold text-slate-900 tabular-nums">{fmt.moneyFull(value)}</span>
    </div>
  );
}

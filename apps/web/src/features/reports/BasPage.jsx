import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { PageShell } from '@/components/ui/page-shell';
import { I } from '@/components/ui/icon';
import { fmt } from '@/lib/fmt';
import { cn } from '@/lib/cn';
import { useAuth } from '@/lib/auth';
import { useBas } from '@/lib/queries/report';
import { toCSV, downloadCSV } from '@/lib/csv';
import { ReportSection, ReportContextBar, RangeDropdown, BasisToggle, Kpi, rangeWindow } from './ReportShell';
import { useFavorites } from './useFavorites';
import { Donut, chartPalette } from './Charts';

const REPORT_ID = 'bas';

export function BasPage() {
  const navigate = useNavigate();
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;
  const { isFav, toggle } = useFavorites();

  const [range, setRange] = useState('this_quarter');
  const [basis, setBasis] = useState('accrual');
  const window = useMemo(() => rangeWindow(range), [range]);
  const filters = useMemo(() => ({ from: window.from, to: window.to, basis }), [window, basis]);
  const q = useBas(workspaceId, filters);
  const d = q.data;
  const gated = d?._gated;

  const onExport = () => {
    if (!d || gated) return;
    const rows = Object.entries(d.labels).map(([code, v]) => ({
      code,
      label: v.label,
      amount: v.amount,
    }));
    rows.push({ code: 'NET GST', label: 'Net GST', amount: d.net_gst });
    rows.push({ code: 'TOTAL OWED', label: 'Total owed', amount: d.total_owed });
    rows.push({ code: 'TOTAL REFUND', label: 'Total refund', amount: d.total_refund });
    const csv = toCSV(rows, [
      { label: 'Label', key: 'code' },
      { label: 'Description', key: 'label' },
      { label: 'Amount', key: 'amount' },
    ]);
    downloadCSV(`bas-${d.from || 'all'}_${d.to || 'all'}.csv`, csv);
  };

  return (
    <PageShell
      title="BAS Summary"
      subtitle="GST collected, GST paid and PAYG withheld — the figures behind your quarterly BAS lodgement."
      actions={
        <>
          <RangeDropdown value={range} onChange={setRange} />
          <BasisToggle value={basis} onChange={setBasis} />
          <Button variant="outline" onClick={onExport} disabled={!d || gated}>
            <I.download size={14} /> Export
          </Button>
        </>
      }
    >
      <ReportContextBar
        onBack={() => navigate('/reports')}
        range={range}
        favorited={isFav(REPORT_ID)}
        onToggleFave={() => toggle(REPORT_ID)}
      />

      {q.isLoading ? (
        <Card className="p-16 text-center text-slate-400 text-sm mt-4">Loading…</Card>
      ) : gated ? (
        <Card className="p-12 mt-4 bg-amber-50 border-amber-200 text-center">
          <I.alertTri size={24} className="mx-auto text-amber-600" />
          <p className="mt-3 text-sm font-semibold text-slate-900">
            BAS is only for GST-registered workspaces
          </p>
          <p className="text-xs text-slate-600 mt-1 max-w-md mx-auto">{d.message}</p>
          <Button variant="outline" onClick={() => navigate('/settings?tab=general')} className="mt-4">
            <I.settings size={13} /> Open business settings
          </Button>
        </Card>
      ) : !d ? null : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-4">
            <Kpi
              label="Net GST"
              value={fmt.money(d.net_gst)}
              sub={d.net_gst > 0 ? 'Owed to ATO' : d.net_gst < 0 ? 'Refund due' : 'Settled'}
              Icon={I.receipt}
              tone={d.net_gst > 0 ? 'rose' : d.net_gst < 0 ? 'emerald' : 'slate'}
            />
            <Kpi
              label="Total owed"
              value={fmt.money(d.total_owed)}
              sub="GST + PAYG to remit"
              Icon={I.banknote}
              tone="amber"
            />
            <Kpi
              label="Total refund"
              value={fmt.money(d.total_refund)}
              sub="Coming back from ATO"
              Icon={I.wallet}
              tone="emerald"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-3 mt-4">
            <ReportSection title="BAS labels" sub={`${d.from || 'all-time'} → ${d.to || 'today'}`}>
              <table className="w-full text-sm">
                <tbody className="divide-y divide-slate-100">
                  {Object.entries(d.labels).map(([code, v]) => (
                    <tr key={code} className="hover:bg-slate-50/60 text-slate-700">
                      <td className="py-2.5 px-2 w-16 font-mono text-xs font-semibold text-slate-700">
                        {code}
                      </td>
                      <td className="py-2.5 px-2">{v.label}</td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-sm font-semibold text-slate-900 whitespace-nowrap">
                        {fmt.moneyFull(v.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ReportSection>

            <ReportSection title="GST owed" sub="Collected vs paid">
              <Donut
                height={220}
                formatCenter={() => fmt.money(d.net_gst)}
                segments={[
                  {
                    name: 'GST collected (1A)',
                    value: d.labels['1A'].amount,
                    color: chartPalette.blue,
                  },
                  {
                    name: 'GST paid (1B)',
                    value: d.labels['1B'].amount,
                    color: chartPalette.slate,
                  },
                ]}
              />
              <p className="text-center text-xs text-slate-500 mt-2">Net GST to remit this period</p>
            </ReportSection>
          </div>

          <Card
            className={cn('p-4 mt-4 text-xs text-slate-600 leading-relaxed', 'bg-slate-50 border-slate-200')}
          >
            <strong className="text-slate-900">Note:</strong> these figures are a starting point. Cross-check
            against your trial balance before lodging. The full BAS workbook (G2 / G10 / G11 / 5A / 5B) is in
            progress as a separate workspace.
          </Card>
        </>
      )}
    </PageShell>
  );
}

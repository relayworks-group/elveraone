import { toast } from 'sonner';
import { usePayrun, useProcessPayrun, useMarkPayrunPaid } from '@/lib/queries/payroll';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { I } from '@/components/ui/icon';
import { fmt } from '@/lib/fmt';

const STATUS_TONE = { draft: 'slate', processed: 'blue', paid: 'green' };

export function PayrunDetail({ workspaceId, payrunId, onBack }) {
  const query = usePayrun(workspaceId, payrunId);
  const process = useProcessPayrun(workspaceId);
  const markPaid = useMarkPayrunPaid(workspaceId);
  const payrun = query.data;

  const handleProcess = async () => {
    try {
      await process.mutateAsync(payrunId);
      toast.success('Pay run processed — tax and super calculated');
    } catch (err) {
      toast.error(err.message || 'Failed to process pay run');
    }
  };

  const handleMarkPaid = async () => {
    try {
      await markPaid.mutateAsync({ id: payrunId });
      toast.success('Pay run marked as paid');
    } catch (err) {
      toast.error(err.message || 'Failed to mark pay run paid');
    }
  };

  if (query.isLoading) {
    return (
      <Card className="p-12 flex items-center justify-center text-slate-400">
        <I.refresh size={20} className="animate-spin" />
      </Card>
    );
  }
  if (query.isError || !payrun) {
    return (
      <Card className="p-8 text-center">
        <I.alertTri size={24} className="text-red-500 mx-auto mb-2" />
        <p className="text-sm font-semibold text-slate-900">Couldn&rsquo;t load pay run</p>
      </Card>
    );
  }

  const items = payrun.items || [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900"
        >
          <I.arrowLeft size={15} /> Back
        </button>
        <div className="flex items-center gap-2">
          {payrun.status === 'draft' && (
            <Button size="md" variant="primary" onClick={handleProcess} disabled={process.isPending}>
              <I.play size={14} /> {process.isPending ? 'Processing…' : 'Process pay run'}
            </Button>
          )}
          {payrun.status === 'processed' && (
            <Button size="md" variant="primary" onClick={handleMarkPaid} disabled={markPaid.isPending}>
              <I.check size={14} /> {markPaid.isPending ? 'Saving…' : 'Mark paid'}
            </Button>
          )}
        </div>
      </div>

      <Card className="p-5">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900">{payrun.payrun_number}</h2>
              <Badge tone={STATUS_TONE[payrun.status] || 'slate'} size="sm" className="capitalize">
                {payrun.status}
              </Badge>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {payrun.period_start} → {payrun.period_end} · paid {payrun.payment_date} ·{' '}
              <span className="capitalize">{payrun.pay_frequency}</span>
            </p>
          </div>
          <div className="grid grid-cols-4 gap-4 text-right">
            <Total label="Gross" value={payrun.total_gross} />
            <Total label="Tax" value={payrun.total_tax} />
            <Total label="Super" value={payrun.total_super} />
            <Total label="Net" value={payrun.total_net} strong />
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50/60 border-b border-slate-200">
              <tr className="text-left">
                {['Employee', 'Hours', 'Gross', 'PAYG tax', 'Super', 'Net'].map((h) => (
                  <th
                    key={h}
                    className="px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((it) => (
                <tr key={it.id}>
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {it.staffMember ? `${it.staffMember.first_name} ${it.staffMember.last_name}` : '—'}
                  </td>
                  <td className="px-4 py-3 tabular-nums text-slate-600">{Number(it.hours)}</td>
                  <td className="px-4 py-3 tabular-nums text-slate-700">{fmt.moneyFull(Number(it.gross))}</td>
                  <td className="px-4 py-3 tabular-nums text-slate-700">{fmt.moneyFull(Number(it.tax))}</td>
                  <td className="px-4 py-3 tabular-nums text-slate-700">
                    {fmt.moneyFull(Number(it.super_amount))}
                  </td>
                  <td className="px-4 py-3 tabular-nums font-medium text-slate-900">
                    {fmt.moneyFull(Number(it.net))}
                  </td>
                </tr>
              ))}
              {items.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-400">
                    No lines. Add active staff members first.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function Total({ label, value, strong }) {
  return (
    <div>
      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{label}</div>
      <div
        className={
          strong ? 'text-sm font-bold text-slate-900 tabular-nums' : 'text-sm text-slate-700 tabular-nums'
        }
      >
        {fmt.moneyFull(Number(value))}
      </div>
    </div>
  );
}

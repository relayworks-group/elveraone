import { toast } from 'sonner';
import { useSuperContributions, flattenSuper, useMarkSuperPaid } from '@/lib/queries/payroll';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { I } from '@/components/ui/icon';
import { fmt } from '@/lib/fmt';

export function SuperDashboard({ workspaceId }) {
  const query = useSuperContributions(workspaceId, { limit: 100 });
  const markPaid = useMarkSuperPaid(workspaceId);
  const rows = flattenSuper(query);

  const accrued = rows.filter((r) => r.status === 'accrued').reduce((s, r) => s + Number(r.amount), 0);
  const paid = rows.filter((r) => r.status === 'paid').reduce((s, r) => s + Number(r.amount), 0);

  const handlePay = async (row) => {
    try {
      await markPaid.mutateAsync({ id: row.id });
      toast.success('Contribution marked as paid');
    } catch (err) {
      toast.error(err.message || 'Failed to mark contribution paid');
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card className="p-5">
          <div className="flex items-center gap-2 text-slate-500">
            <I.piggy size={16} />
            <span className="text-[11px] font-semibold uppercase tracking-wider">Accrued (unpaid)</span>
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{fmt.moneyFull(accrued)}</div>
        </Card>
        <Card className="p-5">
          <div className="flex items-center gap-2 text-slate-500">
            <I.checkCircle size={16} />
            <span className="text-[11px] font-semibold uppercase tracking-wider">Paid</span>
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{fmt.moneyFull(paid)}</div>
        </Card>
      </div>

      {query.isLoading ? (
        <Card className="p-12 flex items-center justify-center text-slate-400">
          <I.refresh size={20} className="animate-spin" />
        </Card>
      ) : rows.length === 0 ? (
        <Card className="p-12 text-center">
          <I.piggy size={28} className="text-slate-300 mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-900">No super contributions yet</p>
          <p className="text-xs text-slate-500 mt-1">
            Contributions accrue automatically when you process a pay run.
          </p>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50/60 border-b border-slate-200">
                <tr className="text-left">
                  {['Employee', 'Quarter', 'Fund', 'Amount', 'Status', ''].map((h) => (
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
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {r.staffMember ? `${r.staffMember.first_name} ${r.staffMember.last_name}` : '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{r.quarter || '—'}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{r.fund_name || '—'}</td>
                    <td className="px-4 py-3 tabular-nums font-medium text-slate-900">
                      {fmt.moneyFull(Number(r.amount))}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={r.status === 'paid' ? 'green' : 'amber'} size="sm" className="capitalize">
                        {r.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {r.status === 'accrued' && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handlePay(r)}
                          disabled={markPaid.isPending}
                        >
                          Mark paid
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

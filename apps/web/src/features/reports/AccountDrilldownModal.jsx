import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { I } from '@/components/ui/icon';
import { fmt } from '@/lib/fmt';
import { cn } from '@/lib/cn';
import { useAccountLedger } from '@/lib/queries/report';
import { toCSV, downloadCSV } from '@/lib/csv';

const SOURCE_LABEL = {
  order: 'Sale',
  invoice_payment: 'Invoice payment',
  expense: 'Expense',
  payroll: 'Pay-run',
  refund: 'Refund',
  inventory_adjustment: 'Inventory',
  manual: 'Manual',
};

// Click any account row in any report → this opens. Loads ledger
// entries via useAccountLedger, shows running balance, exports to CSV.
export function AccountDrilldownModal({ open, onClose, workspaceId, account_id, account_code, from, to }) {
  const q = useAccountLedger(workspaceId, { account_id, from, to }, { enabled: !!open && !!account_id });
  const d = q.data;

  const onExport = () => {
    if (!d) return;
    const csv = toCSV(d.entries, [
      { label: 'Date', key: 'date' },
      { label: 'Memo', key: 'memo' },
      {
        label: 'Source',
        get: (r) => SOURCE_LABEL[r.source_type] || r.source_type,
      },
      { label: 'Description', key: 'description' },
      { label: 'Debit', key: 'debit' },
      { label: 'Credit', key: 'credit' },
      { label: 'Running balance', key: 'running_balance' },
    ]);
    downloadCSV(`account-ledger-${account_code || account_id}-${from || 'all'}_${to || 'all'}.csv`, csv);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={d?.account ? `${d.account.code} — ${d.account.name}` : 'Account ledger'}
      description={
        from || to ? `Entries ${from || '…'} to ${to || '…'}` : 'All-time entries against this account'
      }
      icon={<I.layers size={16} />}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button variant="primary" onClick={onExport} disabled={!d || d.entries.length === 0}>
            <I.download size={13} /> Export CSV
          </Button>
        </>
      }
    >
      {q.isLoading ? (
        <div className="py-8 text-center text-slate-400 text-sm">Loading entries…</div>
      ) : !d ? (
        <div className="py-8 text-center text-slate-400 text-sm">No data.</div>
      ) : d.entries.length === 0 ? (
        <div className="py-8 text-center text-slate-400 text-sm">No entries in this period.</div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <Stat label="Total debits" value={fmt.moneyFull(d.totals.debit)} />
            <Stat label="Total credits" value={fmt.moneyFull(d.totals.credit)} />
            <Stat label={`Net (${d.side.toUpperCase()})`} value={fmt.moneyFull(d.balance)} accent />
          </div>

          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <div className="max-h-[420px] overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50/60 border-b border-slate-200 sticky top-0">
                  <tr className="text-left">
                    <Th>Date</Th>
                    <Th>Source</Th>
                    <Th>Description</Th>
                    <Th align="right">Debit</Th>
                    <Th align="right">Credit</Th>
                    <Th align="right">Running</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {d.entries.map((e) => (
                    <tr key={e.id} className="hover:bg-slate-50/60">
                      <td className="px-3 py-2 text-slate-500 whitespace-nowrap">{e.date}</td>
                      <td className="px-3 py-2 text-slate-700 whitespace-nowrap">
                        {SOURCE_LABEL[e.source_type] || e.source_type}
                      </td>
                      <td className="px-3 py-2 text-slate-700">{e.description || e.memo || '—'}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-900">
                        {e.debit > 0 ? fmt.moneyFull(e.debit) : ''}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-900">
                        {e.credit > 0 ? fmt.moneyFull(e.credit) : ''}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-500">
                        {fmt.moneyFull(e.running_balance)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          {d.truncated ? (
            <p className="text-[11px] text-amber-600 flex items-center gap-1.5">
              <I.alertTri size={12} /> Showing the first {d.entries.length} entries — narrow the period to see
              the rest.
            </p>
          ) : null}
        </div>
      )}
    </Modal>
  );
}

function Stat({ label, value, accent }) {
  return (
    <div className={cn('px-3 py-2 rounded-lg', accent ? 'bg-slate-900 text-white' : 'bg-slate-50')}>
      <p
        className={cn(
          'text-[10px] font-mono uppercase tracking-wider mb-0.5',
          accent ? 'text-white/60' : 'text-slate-500',
        )}
      >
        {label}
      </p>
      <p
        className={cn(
          'font-mono tabular-nums text-sm font-semibold',
          accent ? 'text-white' : 'text-slate-900',
        )}
      >
        {value}
      </p>
    </div>
  );
}

function Th({ children, align = 'left' }) {
  return (
    <th
      className={cn(
        'px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500',
        align === 'right' ? 'text-right' : 'text-left',
      )}
    >
      {children}
    </th>
  );
}

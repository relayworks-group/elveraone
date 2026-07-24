import { toast } from 'sonner';
import { fmt } from '@/lib/fmt';
import { usePurchaseOrder, useReceivePurchaseOrder } from '@/lib/queries/purchase-order';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { I } from '@/components/ui/icon';
import { PO_STATUS } from './status';

export function PurchaseOrderDetail({ workspaceId, purchaseOrderId, onBack, onEdit }) {
  const query = usePurchaseOrder(workspaceId, purchaseOrderId);
  const receive = useReceivePurchaseOrder(workspaceId);
  const po = query.data;

  const handleReceiveAll = async () => {
    try {
      await receive.mutateAsync({ id: purchaseOrderId });
      toast.success('Stock received');
    } catch (err) {
      toast.error(err.message || 'Failed to receive stock');
    }
  };

  if (query.isLoading) {
    return (
      <Card className="p-12 flex items-center justify-center text-slate-400">
        <I.refresh size={20} className="animate-spin" />
      </Card>
    );
  }
  if (query.isError || !po) {
    return (
      <Card className="p-8 text-center">
        <I.alertTri size={24} className="text-red-500 mx-auto mb-2" />
        <p className="text-sm font-semibold text-slate-900">Couldn&rsquo;t load purchase order</p>
        <button onClick={onBack} className="text-xs text-slate-500 mt-2 hover:text-slate-900">
          Back to list
        </button>
      </Card>
    );
  }

  const s = PO_STATUS[po.status] || PO_STATUS.draft;
  const fullyReceived = po.status === 'received';
  const cancelled = po.status === 'cancelled';
  const outstanding = (po.items || []).reduce(
    (n, i) => n + Math.max(0, i.quantity_ordered - i.quantity_received),
    0,
  );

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
          {!fullyReceived && !cancelled && (
            <Button size="md" variant="outline" onClick={() => onEdit(po)}>
              <I.edit size={14} /> Edit
            </Button>
          )}
          {outstanding > 0 && !cancelled && (
            <Button size="md" variant="primary" disabled={receive.isPending} onClick={handleReceiveAll}>
              <I.truck size={14} /> {receive.isPending ? 'Receiving…' : 'Receive all'}
            </Button>
          )}
        </div>
      </div>

      <Card className="p-5 space-y-1">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">{po.po_number}</h2>
            <p className="text-sm text-slate-500">{po.vendor_name}</p>
          </div>
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${s.className}`}
          >
            {s.label}
          </span>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50/60 border-b border-slate-200">
              <tr className="text-left">
                {['Item', 'Ordered', 'Received', 'Unit cost', 'Line total'].map((h) => (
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
              {(po.items || []).map((i) => (
                <tr key={i.id}>
                  <td className="px-4 py-3 align-middle">
                    <div className="font-medium text-slate-900">{i.name}</div>
                    {i.sku && <div className="text-[11px] text-slate-500">{i.sku}</div>}
                  </td>
                  <td className="px-4 py-3 align-middle tabular-nums text-slate-700">{i.quantity_ordered}</td>
                  <td className="px-4 py-3 align-middle tabular-nums text-slate-700">
                    {i.quantity_received}
                  </td>
                  <td className="px-4 py-3 align-middle tabular-nums text-slate-700">
                    {fmt.moneyFull(Number(i.unit_cost))}
                  </td>
                  <td className="px-4 py-3 align-middle tabular-nums font-medium text-slate-900">
                    {fmt.moneyFull(Number(i.line_total))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="p-5 space-y-1 text-sm">
        <Row label="Subtotal" value={fmt.moneyFull(Number(po.subtotal))} />
        <Row label="GST" value={fmt.moneyFull(Number(po.gst_amount))} />
        <Row label="Total" value={fmt.moneyFull(Number(po.total))} bold />
      </Card>
    </div>
  );
}

function Row({ label, value, bold }) {
  return (
    <div className="flex justify-between">
      <span className="text-slate-500">{label}</span>
      <span className={bold ? 'font-semibold text-slate-900 tabular-nums' : 'text-slate-700 tabular-nums'}>
        {value}
      </span>
    </div>
  );
}

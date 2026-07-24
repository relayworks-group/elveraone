import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { PageShell } from '@/components/ui/page-shell';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { I } from '@/components/ui/icon';
import { cn } from '@/lib/cn';
import { useAuth } from '@/lib/auth';
import { fmt } from '@/lib/fmt';
import {
  usePurchaseOrders,
  useCreatePurchaseOrder,
  useUpdatePurchaseOrder,
  useDeletePurchaseOrder,
  useReceivePurchaseOrder,
} from '@/lib/queries/purchase-order';

const today = () => new Date().toISOString().slice(0, 10);
const emptyLine = () => ({ name: '', quantity: 1, unit_cost: '' });

const STATUS_TONE = {
  draft: 'bg-slate-100 text-slate-600',
  ordered: 'bg-blue-100 text-blue-700',
  partial: 'bg-amber-100 text-amber-700',
  received: 'bg-emerald-100 text-emerald-700',
  cancelled: 'bg-slate-100 text-slate-400',
};

function POModal({ open, onClose, initial, workspaceId }) {
  const editing = !!initial?.id;
  const create = useCreatePurchaseOrder(workspaceId);
  const update = useUpdatePurchaseOrder(workspaceId);
  const [form, setForm] = useState({ supplier_name: '', order_date: today(), lines: [emptyLine()] });

  const [seed, setSeed] = useState(null);
  if (open && seed !== (initial?.id || 'new')) {
    setSeed(initial?.id || 'new');
    setForm(
      initial
        ? {
            supplier_name: initial.supplier_name,
            order_date: initial.order_date,
            lines: (initial.items || []).map((it) => ({
              product_id: it.product_id,
              name: it.product_name,
              quantity: it.quantity,
              unit_cost: String(it.unit_cost),
            })),
          }
        : { supplier_name: '', order_date: today(), lines: [emptyLine()] },
    );
  }
  if (!open && seed !== null) setSeed(null);

  const busy = create.isPending || update.isPending;
  const setLine = (i, k, v) =>
    setForm((f) => ({ ...f, lines: f.lines.map((l, idx) => (idx === i ? { ...l, [k]: v } : l)) }));
  const addLine = () => setForm((f) => ({ ...f, lines: [...f.lines, emptyLine()] }));
  const removeLine = (i) => setForm((f) => ({ ...f, lines: f.lines.filter((_, idx) => idx !== i) }));

  const total = form.lines.reduce((s, l) => s + (Number(l.unit_cost) || 0) * (Number(l.quantity) || 0), 0);

  const submit = async () => {
    const lines = form.lines
      .filter((l) => l.name?.trim() && Number(l.quantity) > 0 && Number(l.unit_cost) >= 0)
      .map((l) => ({
        ...(l.product_id ? { product_id: l.product_id } : {}),
        name: l.name.trim(),
        quantity: Number(l.quantity),
        unit_cost: Number(l.unit_cost),
      }));
    if (!form.supplier_name.trim() || lines.length === 0) {
      toast.error('Supplier and at least one line are required');
      return;
    }
    const body = { supplier_name: form.supplier_name.trim(), order_date: form.order_date, lines };
    try {
      if (editing) await update.mutateAsync({ id: initial.id, ...body });
      else await create.mutateAsync(body);
      toast.success(editing ? 'Purchase order updated' : 'Purchase order created');
      onClose();
    } catch (err) {
      toast.error(err.message || 'Could not save purchase order');
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit purchase order' : 'New purchase order'}
      size="lg"
    >
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-medium text-muted-foreground">Supplier</label>
            <Input
              value={form.supplier_name}
              onChange={(e) => setForm((f) => ({ ...f, supplier_name: e.target.value }))}
              placeholder="Acme Supplies"
              autoFocus
            />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Order date</label>
            <Input
              type="date"
              value={form.order_date}
              onChange={(e) => setForm((f) => ({ ...f, order_date: e.target.value }))}
            />
          </div>
        </div>

        <div>
          <label className="text-xs font-medium text-muted-foreground">Lines</label>
          <div className="space-y-2 mt-1">
            {form.lines.map((l, i) => (
              <div key={i} className="flex items-center gap-2">
                <Input
                  className="flex-1"
                  placeholder="Product name (new or existing)"
                  value={l.name}
                  onChange={(e) => setLine(i, 'name', e.target.value)}
                />
                <Input
                  className="w-20"
                  type="number"
                  min="1"
                  placeholder="Qty"
                  value={l.quantity}
                  onChange={(e) => setLine(i, 'quantity', e.target.value)}
                />
                <Input
                  className="w-28"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Unit cost"
                  value={l.unit_cost}
                  onChange={(e) => setLine(i, 'unit_cost', e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => removeLine(i)}
                  disabled={form.lines.length === 1}
                  className="text-muted-foreground hover:text-red-500 disabled:opacity-30"
                >
                  <I.close size={15} />
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={addLine}
            className="text-sm text-muted-foreground hover:text-foreground mt-2 inline-flex items-center gap-1"
          >
            <I.plus size={13} /> Add line
          </button>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-border">
          <span className="text-sm text-muted-foreground">Subtotal (ex GST)</span>
          <span className="font-mono font-semibold">{fmt.moneyFull(total)}</span>
        </div>

        <div className="flex gap-2 pt-1">
          <Button variant="outline" className="flex-1" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button className="flex-1" onClick={submit} disabled={busy}>
            {editing ? 'Save' : 'Create'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export function PurchaseOrders() {
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;
  const [modal, setModal] = useState(null); // null | {} (new) | po (edit)
  const posQ = usePurchaseOrders(workspaceId, {});
  const receive = useReceivePurchaseOrder(workspaceId);
  const del = useDeletePurchaseOrder(workspaceId);

  const rows = useMemo(() => (posQ.data?.pages || []).flatMap((pg) => pg.data || []), [posQ.data]);

  const onReceive = async (po) => {
    if (!window.confirm(`Receive all outstanding stock for ${po.po_number}?`)) return;
    try {
      await receive.mutateAsync({ id: po.id });
      toast.success(`${po.po_number} received`);
    } catch (err) {
      toast.error(err.message || 'Could not receive');
    }
  };

  const onDelete = async (po) => {
    try {
      await del.mutateAsync(po.id);
      toast.success('Purchase order deleted');
    } catch (err) {
      toast.error(err.message || 'Could not delete');
    }
  };

  return (
    <PageShell
      title="Purchase orders"
      subtitle="Order stock from suppliers and receive it into inventory"
      actions={
        <Button onClick={() => setModal({})}>
          <I.plus size={15} className="mr-1" /> New purchase order
        </Button>
      }
    >
      <Card className="p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="px-4 py-2.5 font-medium">PO</th>
                <th className="px-4 py-2.5 font-medium">Supplier</th>
                <th className="px-4 py-2.5 font-medium">Date</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 font-medium text-right">Total</th>
                <th className="px-4 py-2.5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {posQ.isLoading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">
                    Loading…
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">
                    No purchase orders yet.
                  </td>
                </tr>
              ) : (
                rows.map((po) => {
                  const canReceive = po.status !== 'received' && po.status !== 'cancelled';
                  const canEdit = po.status === 'draft' || po.status === 'ordered';
                  return (
                    <tr key={po.id} className="border-b border-border last:border-0 hover:bg-muted/40 group">
                      <td className="px-4 py-2.5 font-mono text-xs">{po.po_number}</td>
                      <td className="px-4 py-2.5 font-medium">{po.supplier_name}</td>
                      <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">{po.order_date}</td>
                      <td className="px-4 py-2.5">
                        <span
                          className={cn(
                            'inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize',
                            STATUS_TONE[po.status],
                          )}
                        >
                          {po.status}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                        {fmt.moneyFull(po.total)}
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        {canReceive && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="mr-2"
                            onClick={() => onReceive(po)}
                            disabled={receive.isPending}
                          >
                            <I.truck size={13} className="mr-1" /> Receive
                          </Button>
                        )}
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => setModal(po)}
                            className="text-muted-foreground hover:text-foreground opacity-0 group-hover:opacity-100 mr-2 align-middle"
                          >
                            <I.edit size={15} />
                          </button>
                        )}
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => onDelete(po)}
                            className="text-muted-foreground hover:text-red-500 opacity-0 group-hover:opacity-100 align-middle"
                          >
                            <I.trash size={15} />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <POModal
        open={!!modal}
        onClose={() => setModal(null)}
        initial={modal && modal.id ? modal : null}
        workspaceId={workspaceId}
      />
    </PageShell>
  );
}

import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { PageShell } from '@/components/ui/page-shell';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { Switch } from '@/components/ui/switch';
import { I } from '@/components/ui/icon';
import { useAuth } from '@/lib/auth';
import { fmt } from '@/lib/fmt';
import { uploadImageDetailed } from '@/lib/upload';
import { useExpenses, useCreateExpense, useUpdateExpense, useDeleteExpense } from '@/lib/queries/expense';

const today = () => new Date().toISOString().slice(0, 10);

const EMPTY = { payee: '', date: today(), total: '', category: '', gst_free: false, attachments: [] };

function ExpenseModal({ open, onClose, initial, workspaceId, onSaved }) {
  const [form, setForm] = useState(initial || EMPTY);
  const [uploading, setUploading] = useState(false);
  const create = useCreateExpense(workspaceId);
  const update = useUpdateExpense(workspaceId);
  const editing = !!initial?.id;
  const busy = create.isPending || update.isPending || uploading;

  // Re-seed the form whenever the modal (re)opens with a different subject.
  const [seed, setSeed] = useState(null);
  if (open && seed !== (initial?.id || 'new')) {
    setSeed(initial?.id || 'new');
    setForm(initial ? { ...EMPTY, ...initial, total: String(initial.total ?? '') } : EMPTY);
  }
  if (!open && seed !== null) setSeed(null);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const attachReceipt = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const res = await uploadImageDetailed(file, 'store_asset', workspaceId);
      set('attachments', [
        ...(form.attachments || []),
        {
          key: (res.key || file.name).slice(0, 512),
          name: file.name,
          type: file.type || '',
          size: file.size || 0,
          url: res.url,
        },
      ]);
    } catch (err) {
      toast.error(err.message || 'Receipt upload failed');
    } finally {
      setUploading(false);
    }
  };

  const submit = async () => {
    const body = {
      payee: form.payee.trim(),
      date: form.date,
      total: Number(form.total),
      category: form.category?.trim() || null,
      gst_free: !!form.gst_free,
      attachments: form.attachments || [],
    };
    if (!body.payee || !(body.total > 0)) {
      toast.error('Payee and a positive total are required');
      return;
    }
    try {
      if (editing) await update.mutateAsync({ id: initial.id, ...body });
      else await create.mutateAsync(body);
      toast.success(editing ? 'Expense updated' : 'Expense recorded');
      onSaved?.();
      onClose();
    } catch (err) {
      toast.error(err.message || 'Could not save expense');
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={editing ? 'Edit expense' : 'Record expense'}>
      <div className="space-y-3">
        <div>
          <label className="text-xs font-medium text-muted-foreground">Payee / supplier</label>
          <Input
            value={form.payee}
            onChange={(e) => set('payee', e.target.value)}
            placeholder="Officeworks"
            autoFocus
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-medium text-muted-foreground">Date</label>
            <Input type="date" value={form.date} onChange={(e) => set('date', e.target.value)} />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Total (incl. GST)</label>
            <Input
              type="number"
              min="0"
              step="0.01"
              value={form.total}
              onChange={(e) => set('total', e.target.value)}
            />
          </div>
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground">Category</label>
          <Input
            value={form.category || ''}
            onChange={(e) => set('category', e.target.value)}
            placeholder="Office supplies"
          />
        </div>
        <label className="flex items-center justify-between py-1">
          <span className="text-sm">GST-free expense</span>
          <Switch checked={!!form.gst_free} onCheckedChange={(v) => set('gst_free', v)} />
        </label>

        <div>
          <label className="text-xs font-medium text-muted-foreground">Receipt</label>
          <div className="flex items-center gap-2 mt-1">
            <label className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md border border-border text-sm cursor-pointer hover:bg-muted">
              <I.upload size={14} /> {uploading ? 'Uploading…' : 'Attach'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => attachReceipt(e.target.files?.[0])}
              />
            </label>
            {(form.attachments || []).map((a, i) => (
              <span key={i} className="text-xs text-muted-foreground truncate max-w-[160px]">
                {a.name}
              </span>
            ))}
          </div>
        </div>

        <div className="flex gap-2 pt-2">
          <Button variant="outline" className="flex-1" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button className="flex-1" onClick={submit} disabled={busy}>
            {editing ? 'Save' : 'Record expense'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export function Expenses() {
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(null); // null | {} (new) | expense (edit)

  const expensesQ = useExpenses(workspaceId, {});
  const del = useDeleteExpense(workspaceId);

  const rows = useMemo(() => {
    const all = (expensesQ.data?.pages || []).flatMap((pg) => pg.data || []);
    const q = search.trim().toLowerCase();
    return q ? all.filter((e) => e.payee.toLowerCase().includes(q)) : all;
  }, [expensesQ.data, search]);

  const remove = async (id) => {
    try {
      await del.mutateAsync(id);
      toast.success('Expense deleted');
    } catch (err) {
      toast.error(err.message || 'Could not delete');
    }
  };

  return (
    <PageShell
      title="Expenses"
      subtitle="Record business costs and attach receipts"
      actions={
        <Button onClick={() => setModal({})}>
          <I.plus size={15} className="mr-1" /> Record expense
        </Button>
      }
    >
      <Card className="p-0 overflow-hidden">
        <div className="p-3 border-b border-border">
          <div className="relative max-w-xs">
            <I.search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search payee…"
              className="pl-9"
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="px-4 py-2.5 font-medium">Date</th>
                <th className="px-4 py-2.5 font-medium">Payee</th>
                <th className="px-4 py-2.5 font-medium">Category</th>
                <th className="px-4 py-2.5 font-medium text-right">Total</th>
                <th className="px-4 py-2.5 font-medium" />
              </tr>
            </thead>
            <tbody>
              {expensesQ.isLoading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">
                    Loading…
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">
                    No expenses yet.
                  </td>
                </tr>
              ) : (
                rows.map((e) => (
                  <tr key={e.id} className="border-b border-border last:border-0 hover:bg-muted/40 group">
                    <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">{e.date}</td>
                    <td className="px-4 py-2.5 font-medium">
                      {e.payee}
                      {e.attachments?.length > 0 && (
                        <I.receipt size={13} className="inline ml-1.5 text-muted-foreground" />
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground">{e.category || '—'}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                      {fmt.moneyFull(e.total)}
                      {e.gst_free && <span className="ml-1 text-[10px] text-muted-foreground">GST-free</span>}
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setModal(e)}
                        className="text-muted-foreground hover:text-foreground opacity-0 group-hover:opacity-100 mr-2"
                      >
                        <I.edit size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(e.id)}
                        className="text-muted-foreground hover:text-red-500 opacity-0 group-hover:opacity-100"
                      >
                        <I.trash size={15} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <ExpenseModal
        open={!!modal}
        onClose={() => setModal(null)}
        initial={modal && modal.id ? modal : null}
        workspaceId={workspaceId}
      />
    </PageShell>
  );
}

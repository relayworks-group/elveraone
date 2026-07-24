import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { useAccounts, useSeedDefaultAccounts } from '@/lib/queries/account';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { NativeSelect } from '@/components/ui/native-select';
import { I } from '@/components/ui/icon';

function today() {
  return new Date().toISOString().slice(0, 10);
}

function defaultsFrom(expense) {
  return {
    vendor_name: expense?.vendor_name || '',
    category_account_id: expense?.category_account_id || '',
    expense_date: expense?.expense_date || today(),
    total: expense?.total != null ? String(expense.total) : '',
    gst_status: expense?.gst_status || 'taxable',
    status: expense?.status || 'unpaid',
    reference: expense?.reference || '',
    description: expense?.description || '',
    attachmentsText: Array.isArray(expense?.attachments)
      ? expense.attachments.map((a) => a.url).join('\n')
      : '',
  };
}

function toPayload(v) {
  const attachments = v.attachmentsText
    ? v.attachmentsText
        .split('\n')
        .map((u) => u.trim())
        .filter(Boolean)
        .map((url) => ({ url }))
    : null;
  return {
    vendor_name: v.vendor_name?.trim() || null,
    category_account_id: v.category_account_id || null,
    expense_date: v.expense_date,
    total: Number(v.total),
    gst_status: v.gst_status,
    status: v.status,
    reference: v.reference?.trim() || null,
    description: v.description?.trim() || null,
    attachments: attachments && attachments.length ? attachments : null,
  };
}

export function ExpenseFormPage({ workspaceId, expense, onCancel, onSave, saving }) {
  const isEdit = !!expense;
  const accountsQuery = useAccounts(workspaceId, { type: 'expense' });
  const seedAccounts = useSeedDefaultAccounts(workspaceId);
  const expenseAccounts = accountsQuery.data || [];

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ defaultValues: defaultsFrom(expense) });

  const submit = handleSubmit((values) => {
    if (!values.total || Number(values.total) <= 0) return;
    onSave(toPayload(values));
  });

  const handleSeed = async () => {
    try {
      await seedAccounts.mutateAsync();
      toast.success('Chart of accounts created');
    } catch (err) {
      toast.error(err.message || 'Failed to seed accounts');
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900"
        >
          <I.arrowLeft size={15} /> Back
        </button>
        <div className="flex items-center gap-2">
          <Button type="button" size="md" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" size="md" variant="primary" disabled={saving}>
            {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Record expense'}
          </Button>
        </div>
      </div>

      <Card className="p-5 space-y-4">
        <h2 className="text-sm font-semibold text-slate-900">{isEdit ? 'Edit expense' : 'New expense'}</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Vendor">
            <Input {...register('vendor_name')} placeholder="Officeworks" />
          </Field>
          <Field label="Date">
            <Input type="date" {...register('expense_date')} />
          </Field>
          <Field label="Total (GST inclusive)" error={errors.total ? 'Required' : null}>
            <Input
              type="number"
              step="0.01"
              min="0"
              {...register('total', { required: true })}
              placeholder="110.00"
            />
          </Field>
          <Field label="GST treatment">
            <NativeSelect {...register('gst_status')}>
              <option value="taxable">Taxable (10% GST)</option>
              <option value="gst_free">GST free</option>
              <option value="input_taxed">Input taxed</option>
            </NativeSelect>
          </Field>
          <Field
            label="Category account"
            hint={
              expenseAccounts.length === 0 ? 'No expense accounts — defaults to General Expenses' : undefined
            }
          >
            <NativeSelect {...register('category_account_id')}>
              <option value="">General Expenses (default)</option>
              {expenseAccounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.code} · {a.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Status">
            <NativeSelect {...register('status')}>
              <option value="unpaid">Unpaid (Accounts payable)</option>
              <option value="paid">Paid (from bank)</option>
            </NativeSelect>
          </Field>
        </div>

        {expenseAccounts.length === 0 && (
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>Chart of accounts not set up?</span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={seedAccounts.isPending}
              onClick={handleSeed}
            >
              {seedAccounts.isPending ? 'Seeding…' : 'Seed default accounts'}
            </Button>
          </div>
        )}

        <Field label="Reference">
          <Input {...register('reference')} placeholder="Invoice # or receipt ref" />
        </Field>
        <Field label="Description">
          <Textarea rows={2} {...register('description')} placeholder="What was this expense for?" />
        </Field>
        <Field label="Receipt URLs" hint="One URL per line (from your file uploads)">
          <Textarea rows={2} {...register('attachmentsText')} placeholder="https://…/receipt.pdf" />
        </Field>
      </Card>
    </form>
  );
}

function Field({ label, hint, error, children }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium text-slate-700">{label}</Label>
      {children}
      {hint && !error && <p className="text-[11px] text-slate-400">{hint}</p>}
      {error && <p className="text-[11px] text-red-600">{error}</p>}
    </div>
  );
}

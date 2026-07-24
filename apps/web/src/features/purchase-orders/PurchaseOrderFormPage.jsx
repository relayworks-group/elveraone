import { useForm, useFieldArray } from 'react-hook-form';
import { fmt } from '@/lib/fmt';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { NativeSelect } from '@/components/ui/native-select';
import { I } from '@/components/ui/icon';

function defaultsFrom(po) {
  return {
    vendor_name: po?.vendor_name || '',
    status: po?.status === 'ordered' ? 'ordered' : 'draft',
    order_date: po?.order_date || '',
    expected_date: po?.expected_date || '',
    notes: po?.notes || '',
    items:
      Array.isArray(po?.items) && po.items.length
        ? po.items.map((i) => ({
            product_id: i.product_id || '',
            name: i.name,
            sku: i.sku || '',
            quantity_ordered: String(i.quantity_ordered),
            unit_cost: String(i.unit_cost),
          }))
        : [{ product_id: '', name: '', sku: '', quantity_ordered: '1', unit_cost: '' }],
  };
}

function toPayload(v) {
  return {
    vendor_name: v.vendor_name.trim(),
    status: v.status,
    order_date: v.order_date || null,
    expected_date: v.expected_date || null,
    notes: v.notes?.trim() || null,
    items: v.items
      .filter((i) => i.name?.trim())
      .map((i) => ({
        product_id: i.product_id || null,
        name: i.name.trim(),
        sku: i.sku?.trim() || null,
        quantity_ordered: Number(i.quantity_ordered),
        unit_cost: Number(i.unit_cost),
      })),
  };
}

export function PurchaseOrderFormPage({ po, onCancel, onSave, saving }) {
  const isEdit = !!po;
  const {
    register,
    handleSubmit,
    control,
    watch,
    formState: { errors },
  } = useForm({ defaultValues: defaultsFrom(po) });
  const { fields, append, remove } = useFieldArray({ control, name: 'items' });

  const items = watch('items');
  const subtotal = (items || []).reduce(
    (s, i) => s + (Number(i.quantity_ordered) || 0) * (Number(i.unit_cost) || 0),
    0,
  );

  const submit = handleSubmit((values) => {
    const payload = toPayload(values);
    if (!payload.vendor_name || payload.items.length === 0) return;
    onSave(payload);
  });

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
            {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create purchase order'}
          </Button>
        </div>
      </div>

      <Card className="p-5 space-y-4">
        <h2 className="text-sm font-semibold text-slate-900">
          {isEdit ? 'Edit purchase order' : 'New purchase order'}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Vendor" error={errors.vendor_name ? 'Required' : null}>
            <Input {...register('vendor_name', { required: true })} placeholder="Acme Supplies" />
          </Field>
          <Field label="Status">
            <NativeSelect {...register('status')}>
              <option value="draft">Draft</option>
              <option value="ordered">Ordered</option>
            </NativeSelect>
          </Field>
          <Field label="Order date">
            <Input type="date" {...register('order_date')} />
          </Field>
          <Field label="Expected date">
            <Input type="date" {...register('expected_date')} />
          </Field>
        </div>
      </Card>

      <Card className="p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">Line items</h2>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              append({ product_id: '', name: '', sku: '', quantity_ordered: '1', unit_cost: '' })
            }
          >
            <I.plus size={13} /> Add line
          </Button>
        </div>

        <div className="space-y-2">
          {fields.map((field, idx) => (
            <div key={field.id} className="grid grid-cols-12 gap-2 items-start">
              <div className="col-span-5">
                <Input {...register(`items.${idx}.name`)} placeholder="Item name" />
              </div>
              <div className="col-span-2">
                <Input {...register(`items.${idx}.sku`)} placeholder="SKU" />
              </div>
              <div className="col-span-2">
                <Input
                  type="number"
                  min="1"
                  step="1"
                  {...register(`items.${idx}.quantity_ordered`)}
                  placeholder="Qty"
                />
              </div>
              <div className="col-span-2">
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  {...register(`items.${idx}.unit_cost`)}
                  placeholder="Unit cost"
                />
              </div>
              <div className="col-span-1 flex justify-end pt-1">
                {fields.length > 1 && (
                  <button
                    type="button"
                    onClick={() => remove(idx)}
                    className="text-slate-400 hover:text-red-500"
                    aria-label="Remove line"
                  >
                    <I.trash size={15} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="flex justify-end border-t border-slate-100 pt-3 text-sm">
          <span className="text-slate-500 mr-3">Subtotal (ex GST)</span>
          <span className="font-semibold text-slate-900 tabular-nums">{fmt.moneyFull(subtotal)}</span>
        </div>
      </Card>

      <Card className="p-5">
        <Field label="Notes">
          <Textarea rows={2} {...register('notes')} placeholder="Delivery instructions, terms…" />
        </Field>
      </Card>
    </form>
  );
}

function Field({ label, error, children }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium text-slate-700">{label}</Label>
      {children}
      {error && <p className="text-[11px] text-red-600">{error}</p>}
    </div>
  );
}

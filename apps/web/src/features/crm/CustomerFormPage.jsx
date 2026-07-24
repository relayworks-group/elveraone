import { useForm } from 'react-hook-form';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { I } from '@/components/ui/icon';

function defaultsFrom(customer) {
  const a = customer?.billing_address || {};
  return {
    name: customer?.name || '',
    email: customer?.email || '',
    phone: customer?.phone || '',
    company: customer?.company || '',
    tagsText: Array.isArray(customer?.tags) ? customer.tags.join(', ') : '',
    notes: customer?.notes || '',
    addr_line1: a.line1 || '',
    addr_city: a.city || '',
    addr_state: a.state || '',
    addr_postcode: a.postcode || '',
    addr_country: a.country || '',
  };
}

/** Build the API payload from form values (tags → array, address → object|null). */
function toPayload(v) {
  const tags = v.tagsText
    ? v.tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
    : [];
  const address = {
    line1: v.addr_line1?.trim() || null,
    city: v.addr_city?.trim() || null,
    state: v.addr_state?.trim() || null,
    postcode: v.addr_postcode?.trim() || null,
    country: v.addr_country?.trim() || null,
  };
  const hasAddress = Object.values(address).some(Boolean);
  return {
    name: v.name?.trim() || null,
    email: v.email?.trim() || null,
    phone: v.phone?.trim() || null,
    company: v.company?.trim() || null,
    tags,
    notes: v.notes?.trim() || null,
    billing_address: hasAddress ? address : null,
  };
}

export function CustomerFormPage({ customer, onCancel, onSave, saving }) {
  const isEdit = !!customer;
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ defaultValues: defaultsFrom(customer) });

  const submit = handleSubmit((values) => {
    // At least a name or an email must be present (server enforces too).
    if (!values.name?.trim() && !values.email?.trim()) {
      return;
    }
    onSave(toPayload(values));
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
            {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create customer'}
          </Button>
        </div>
      </div>

      <Card className="p-5 space-y-4">
        <h2 className="text-sm font-semibold text-slate-900">{isEdit ? 'Edit customer' : 'New customer'}</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Name" error={!errors.name ? null : 'Required'}>
            <Input {...register('name')} placeholder="Jane Doe" />
          </Field>
          <Field label="Email">
            <Input type="email" {...register('email')} placeholder="jane@example.com" />
          </Field>
          <Field label="Phone">
            <Input {...register('phone')} placeholder="+61 400 000 000" />
          </Field>
          <Field label="Company">
            <Input {...register('company')} placeholder="Acme Pty Ltd" />
          </Field>
        </div>
        <Field label="Tags" hint="Comma-separated, e.g. vip, wholesale">
          <Input {...register('tagsText')} placeholder="vip, newsletter" />
        </Field>
        <Field label="Notes">
          <Textarea rows={3} {...register('notes')} placeholder="Internal notes about this customer…" />
        </Field>
      </Card>

      <Card className="p-5 space-y-4">
        <h2 className="text-sm font-semibold text-slate-900">Billing address</h2>
        <Field label="Address line 1">
          <Input {...register('addr_line1')} placeholder="123 Main St" />
        </Field>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Field label="City">
            <Input {...register('addr_city')} />
          </Field>
          <Field label="State">
            <Input {...register('addr_state')} />
          </Field>
          <Field label="Postcode">
            <Input {...register('addr_postcode')} />
          </Field>
          <Field label="Country">
            <Input {...register('addr_country')} placeholder="Australia" />
          </Field>
        </div>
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

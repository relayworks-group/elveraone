import { useForm } from 'react-hook-form';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { I } from '@/components/ui/icon';

function defaultsFrom(staff) {
  return {
    first_name: staff?.first_name || '',
    last_name: staff?.last_name || '',
    email: staff?.email || '',
    phone: staff?.phone || '',
    employment_type: staff?.employment_type || 'full_time',
    pay_basis: staff?.pay_basis || 'salary',
    pay_rate: staff?.pay_rate ?? '',
    standard_hours: staff?.standard_hours ?? '',
    tax_scale: staff?.tax_scale || '2',
    claims_tax_free_threshold: staff?.claims_tax_free_threshold ?? true,
    has_help_debt: staff?.has_help_debt ?? false,
    super_rate: staff != null ? Number(staff.super_rate ?? 0.12) * 100 : 12,
    super_fund_name: staff?.super_fund_name || '',
    super_member_number: staff?.super_member_number || '',
    tfn: '',
    bank_bsb: '',
    bank_account: '',
    bank_account_name: staff?.bank_account_name || '',
    start_date: staff?.start_date || '',
    is_active: staff?.is_active ?? true,
  };
}

/** Only send sensitive fields when the user actually typed a value. */
function toPayload(v) {
  const p = {
    first_name: v.first_name?.trim(),
    last_name: v.last_name?.trim(),
    email: v.email?.trim() || null,
    phone: v.phone?.trim() || null,
    employment_type: v.employment_type,
    pay_basis: v.pay_basis,
    pay_rate: Number(v.pay_rate) || 0,
    standard_hours: Number(v.standard_hours) || 0,
    tax_scale: v.tax_scale,
    claims_tax_free_threshold: !!v.claims_tax_free_threshold,
    has_help_debt: !!v.has_help_debt,
    super_rate: (Number(v.super_rate) || 0) / 100,
    super_fund_name: v.super_fund_name?.trim() || null,
    super_member_number: v.super_member_number?.trim() || null,
    bank_account_name: v.bank_account_name?.trim() || null,
    start_date: v.start_date || null,
    is_active: !!v.is_active,
  };
  if (v.tfn?.trim()) p.tfn = v.tfn.trim();
  if (v.bank_bsb?.trim()) p.bank_bsb = v.bank_bsb.trim();
  if (v.bank_account?.trim()) p.bank_account = v.bank_account.trim();
  return p;
}

export function StaffFormPage({ staff, onCancel, onSave, saving }) {
  const isEdit = !!staff;
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ defaultValues: defaultsFrom(staff) });

  const submit = handleSubmit((values) => onSave(toPayload(values)));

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
            {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Add staff member'}
          </Button>
        </div>
      </div>

      <Card className="p-5 space-y-4">
        <h2 className="text-sm font-semibold text-slate-900">Personal details</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="First name" error={errors.first_name ? 'Required' : null}>
            <Input {...register('first_name', { required: true })} placeholder="Jane" />
          </Field>
          <Field label="Last name" error={errors.last_name ? 'Required' : null}>
            <Input {...register('last_name', { required: true })} placeholder="Doe" />
          </Field>
          <Field label="Email">
            <Input type="email" {...register('email')} placeholder="jane@example.com" />
          </Field>
          <Field label="Phone">
            <Input {...register('phone')} placeholder="+61 400 000 000" />
          </Field>
          <Field label="Start date">
            <Input type="date" {...register('start_date')} />
          </Field>
          <Field label="Employment type">
            <NativeSelect {...register('employment_type')}>
              <option value="full_time">Full time</option>
              <option value="part_time">Part time</option>
              <option value="casual">Casual</option>
            </NativeSelect>
          </Field>
        </div>
      </Card>

      <Card className="p-5 space-y-4">
        <h2 className="text-sm font-semibold text-slate-900">Pay &amp; tax</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Pay basis">
            <NativeSelect {...register('pay_basis')}>
              <option value="salary">Annual salary</option>
              <option value="hourly">Hourly</option>
            </NativeSelect>
          </Field>
          <Field label="Pay rate" hint="Annual salary, or hourly rate for hourly staff">
            <Input type="number" step="0.01" {...register('pay_rate')} placeholder="0.00" />
          </Field>
          <Field label="Standard hours per period" hint="Used to pre-fill draft pay runs">
            <Input type="number" step="0.01" {...register('standard_hours')} placeholder="0" />
          </Field>
          <Field label="Tax scale" hint="ATO PAYG withholding scale">
            <NativeSelect {...register('tax_scale')}>
              <option value="2">2 — Tax-free threshold claimed</option>
              <option value="1">1 — No tax-free threshold</option>
              <option value="3">3 — Foreign resident</option>
              <option value="4">4 — No TFN provided</option>
            </NativeSelect>
          </Field>
        </div>
        <div className="flex flex-wrap gap-6 pt-1">
          <label className="inline-flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" {...register('claims_tax_free_threshold')} className="h-4 w-4" />
            Claims the tax-free threshold
          </label>
          <label className="inline-flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" {...register('has_help_debt')} className="h-4 w-4" />
            Has a HELP/HECS debt
          </label>
          <label className="inline-flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" {...register('is_active')} className="h-4 w-4" />
            Active
          </label>
        </div>
      </Card>

      <Card className="p-5 space-y-4">
        <h2 className="text-sm font-semibold text-slate-900">Superannuation</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Field label="Super rate (%)">
            <Input type="number" step="0.01" {...register('super_rate')} placeholder="12" />
          </Field>
          <Field label="Fund name">
            <Input {...register('super_fund_name')} placeholder="e.g. AustralianSuper" />
          </Field>
          <Field label="Member number">
            <Input {...register('super_member_number')} />
          </Field>
        </div>
      </Card>

      <Card className="p-5 space-y-4">
        <div className="flex items-center gap-2">
          <I.lock size={14} className="text-slate-400" />
          <h2 className="text-sm font-semibold text-slate-900">Tax file number &amp; bank (encrypted)</h2>
        </div>
        <p className="text-[11px] text-slate-400 -mt-2">
          Stored encrypted and never shown again. Leave blank to keep the existing value.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field
            label="Tax file number"
            hint={staff?.tfn_set ? 'Currently set — leave blank to keep' : undefined}
          >
            <Input {...register('tfn')} placeholder={staff?.tfn_set ? '•••• (set)' : '123456789'} />
          </Field>
          <Field label="Account name">
            <Input {...register('bank_account_name')} placeholder="Jane Doe" />
          </Field>
          <Field label="BSB" hint={staff?.bank_bsb_set ? 'Currently set' : undefined}>
            <Input {...register('bank_bsb')} placeholder={staff?.bank_bsb_set ? '••••••' : '123-456'} />
          </Field>
          <Field label="Account number" hint={staff?.bank_account_set ? 'Currently set' : undefined}>
            <Input
              {...register('bank_account')}
              placeholder={staff?.bank_account_set ? '••••••' : '12345678'}
            />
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

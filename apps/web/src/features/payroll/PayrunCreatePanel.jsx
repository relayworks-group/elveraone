import { useForm } from 'react-hook-form';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { I } from '@/components/ui/icon';

export function PayrunCreatePanel({ onCancel, onSave, saving }) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    defaultValues: { period_start: '', period_end: '', payment_date: '', pay_frequency: 'fortnightly' },
  });

  const submit = handleSubmit((v) =>
    onSave({
      period_start: v.period_start,
      period_end: v.period_end,
      payment_date: v.payment_date,
      pay_frequency: v.pay_frequency,
    }),
  );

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
            {saving ? 'Creating…' : 'Create draft'}
          </Button>
        </div>
      </div>

      <Card className="p-5 space-y-4">
        <h2 className="text-sm font-semibold text-slate-900">New pay run</h2>
        <p className="text-[11px] text-slate-400 -mt-2">
          A draft line is created for every active staff member. You can process it once created.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Pay frequency">
            <NativeSelect {...register('pay_frequency')}>
              <option value="weekly">Weekly</option>
              <option value="fortnightly">Fortnightly</option>
              <option value="monthly">Monthly</option>
            </NativeSelect>
          </Field>
          <Field label="Payment date" error={errors.payment_date ? 'Required' : null}>
            <Input type="date" {...register('payment_date', { required: true })} />
          </Field>
          <Field label="Period start" error={errors.period_start ? 'Required' : null}>
            <Input type="date" {...register('period_start', { required: true })} />
          </Field>
          <Field label="Period end" error={errors.period_end ? 'Required' : null}>
            <Input type="date" {...register('period_end', { required: true })} />
          </Field>
        </div>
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

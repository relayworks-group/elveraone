import { useEffect, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { toast } from 'sonner';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { NativeSelect } from '@/components/ui/native-select';
import { Switch } from '@/components/ui/switch';
import { PageShell } from '@/components/ui/page-shell';
import { I } from '@/components/ui/icon';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';

const CURRENCIES = ['AUD', 'NZD', 'USD', 'GBP'];

const TIMEZONES = [
  { value: 'Australia/Sydney', label: 'Sydney (AEST/AEDT)' },
  { value: 'Australia/Melbourne', label: 'Melbourne (AEST/AEDT)' },
  { value: 'Australia/Brisbane', label: 'Brisbane (AEST)' },
  { value: 'Australia/Perth', label: 'Perth (AWST)' },
  { value: 'Australia/Adelaide', label: 'Adelaide (ACST/ACDT)' },
  { value: 'Australia/Hobart', label: 'Hobart (AEST/AEDT)' },
  { value: 'Australia/Darwin', label: 'Darwin (ACST)' },
];

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function formatAbn(value) {
  const digits = (value || '').replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 5) return `${digits.slice(0, 2)} ${digits.slice(2)}`;
  if (digits.length <= 8) return `${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5)}`;
  return `${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5, 8)} ${digits.slice(8)}`;
}

export function BusinessSettings() {
  const { currentWorkspace } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const { register, handleSubmit, control, reset, setValue, watch } = useForm({
    defaultValues: {
      business_name: '',
      abn: '',
      currency: 'AUD',
      timezone: 'Australia/Sydney',
      financial_year_start: '7',
      accounting_basis: 'accrual',
      gst_registered: false,
      has_staff: false,
    },
  });

  useEffect(() => {
    if (!currentWorkspace?.id) return;
    setLoading(true);
    api('/workspaces/business-settings', {
      headers: { 'X-Workspace-Id': currentWorkspace.id },
    })
      .then((res) => {
        const d = res.data || res;
        reset({
          business_name: d.business_name || '',
          abn: formatAbn(d.abn || ''),
          currency: d.currency || 'AUD',
          timezone: d.timezone || 'Australia/Sydney',
          financial_year_start: String(d.financial_year_start || '7'),
          accounting_basis: d.accounting_basis || 'accrual',
          gst_registered: !!d.gst_registered,
          has_staff: !!d.has_staff,
        });
      })
      .catch(() => toast.error('Failed to load business settings'))
      .finally(() => setLoading(false));
  }, [currentWorkspace?.id, reset]);

  const onSubmit = async (values) => {
    setSaving(true);
    try {
      await api('/workspaces/business-settings', {
        method: 'PATCH',
        headers: { 'X-Workspace-Id': currentWorkspace.id },
        body: {
          ...values,
          abn: values.abn.replace(/\s/g, ''),
          financial_year_start: Number(values.financial_year_start),
        },
      });
      toast.success('Business settings saved');
    } catch (err) {
      toast.error(err.message || 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <PageShell title="Business setup" subtitle="Loading…">
        <Card className="p-12 flex items-center justify-center">
          <I.refresh size={20} className="text-slate-400 animate-spin" />
        </Card>
      </PageShell>
    );
  }

  return (
    <PageShell
      title="Business setup"
      subtitle="Configure your business details and accounting preferences."
    >
      <Card className="p-6 max-w-2xl">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          <div>
            <Label htmlFor="business_name">Business name</Label>
            <Input
              id="business_name"
              {...register('business_name')}
              placeholder="My Business Pty Ltd"
              className="mt-1.5"
            />
          </div>

          <div>
            <Label htmlFor="abn">ABN</Label>
            <Input
              id="abn"
              placeholder="XX XXX XXX XXX"
              value={watch('abn')}
              onChange={(e) => setValue('abn', formatAbn(e.target.value))}
              className="mt-1.5"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label>Currency</Label>
              <Controller
                name="currency"
                control={control}
                render={({ field }) => (
                  <NativeSelect value={field.value} onChange={(e) => field.onChange(e.target.value)} className="mt-1.5">
                    {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </NativeSelect>
                )}
              />
            </div>

            <div>
              <Label>Timezone</Label>
              <Controller
                name="timezone"
                control={control}
                render={({ field }) => (
                  <NativeSelect value={field.value} onChange={(e) => field.onChange(e.target.value)} className="mt-1.5">
                    {TIMEZONES.map((tz) => <option key={tz.value} value={tz.value}>{tz.label}</option>)}
                  </NativeSelect>
                )}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label>Financial year start</Label>
              <Controller
                name="financial_year_start"
                control={control}
                render={({ field }) => (
                  <NativeSelect value={field.value} onChange={(e) => field.onChange(e.target.value)} className="mt-1.5">
                    {MONTHS.map((m, i) => <option key={i + 1} value={String(i + 1)}>{m}</option>)}
                  </NativeSelect>
                )}
              />
            </div>

            <div>
              <Label>Accounting basis</Label>
              <Controller
                name="accounting_basis"
                control={control}
                render={({ field }) => (
                  <NativeSelect value={field.value} onChange={(e) => field.onChange(e.target.value)} className="mt-1.5">
                    <option value="accrual">Accrual</option>
                    <option value="cash">Cash</option>
                  </NativeSelect>
                )}
              />
            </div>
          </div>

          <div className="space-y-2 pt-2">
            <Controller
              name="gst_registered"
              control={control}
              render={({ field }) => (
                <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                  <div>
                    <p className="text-sm font-medium text-slate-900">GST registered</p>
                    <p className="text-xs text-slate-500">Enable if your business is registered for GST.</p>
                  </div>
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                </div>
              )}
            />

            <Controller
              name="has_staff"
              control={control}
              render={({ field }) => (
                <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                  <div>
                    <p className="text-sm font-medium text-slate-900">Pay staff</p>
                    <p className="text-xs text-slate-500">Enable payroll features for managing employees.</p>
                  </div>
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                </div>
              )}
            />
          </div>

          <div className="pt-2">
            <Button type="submit" disabled={saving} variant="primary">
              {saving ? 'Saving…' : 'Save changes'}
            </Button>
          </div>
        </form>
      </Card>
    </PageShell>
  );
}

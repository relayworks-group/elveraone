import { useEffect, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { Building2, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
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
      <div className="flex items-center justify-center p-12">
        <Loader2 className="w-5 h-5 animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-slate-600" />
            <CardTitle className="text-lg">Business Setup</CardTitle>
          </div>
          <CardDescription>Configure your business details and accounting preferences.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            {/* Business Name */}
            <div className="space-y-1.5">
              <Label htmlFor="business_name">Business Name</Label>
              <Input id="business_name" {...register('business_name')} placeholder="My Business Pty Ltd" />
            </div>

            {/* ABN */}
            <div className="space-y-1.5">
              <Label htmlFor="abn">ABN</Label>
              <Input
                id="abn"
                placeholder="XX XXX XXX XXX"
                value={watch('abn')}
                onChange={(e) => setValue('abn', formatAbn(e.target.value))}
              />
            </div>

            {/* Currency */}
            <div className="space-y-1.5">
              <Label>Currency</Label>
              <Controller
                name="currency"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CURRENCIES.map((c) => (
                        <SelectItem key={c} value={c}>{c}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            {/* Timezone */}
            <div className="space-y-1.5">
              <Label>Timezone</Label>
              <Controller
                name="timezone"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TIMEZONES.map((tz) => (
                        <SelectItem key={tz.value} value={tz.value}>{tz.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            {/* Financial Year Start */}
            <div className="space-y-1.5">
              <Label>Financial Year Start</Label>
              <Controller
                name="financial_year_start"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {MONTHS.map((m, i) => (
                        <SelectItem key={i + 1} value={String(i + 1)}>{m}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            {/* Accounting Basis */}
            <div className="space-y-1.5">
              <Label>Accounting Basis</Label>
              <Controller
                name="accounting_basis"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="accrual">Accrual</SelectItem>
                      <SelectItem value="cash">Cash</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            {/* Toggles */}
            <div className="space-y-4 pt-2">
              <Controller
                name="gst_registered"
                control={control}
                render={({ field }) => (
                  <div className="flex items-center justify-between">
                    <div>
                      <Label>GST Registered</Label>
                      <p className="text-xs text-slate-500 mt-0.5">Enable if your business is registered for GST</p>
                    </div>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </div>
                )}
              />

              <Controller
                name="has_staff"
                control={control}
                render={({ field }) => (
                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Has Staff</Label>
                      <p className="text-xs text-slate-500 mt-0.5">Enable payroll features for managing employees</p>
                    </div>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </div>
                )}
              />
            </div>

            <div className="pt-4">
              <Button type="submit" disabled={saving} className="w-full sm:w-auto">
                {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Save Changes
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

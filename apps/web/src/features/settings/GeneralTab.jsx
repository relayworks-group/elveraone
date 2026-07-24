import { useEffect, useRef, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { toast } from 'sonner';
import { ALLOWED_IMAGE_CONTENT_TYPES, MAX_IMAGE_BYTES } from '@elvera/shared';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { NativeSelect } from '@/components/ui/native-select';
import { Switch } from '@/components/ui/switch';
import { Avatar } from '@/components/ui/avatar';
import { I } from '@/components/ui/icon';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { uploadImage } from '@/lib/upload';
import { useBusinessSettings, useUpdateBusinessSettings } from '@/lib/queries/workspace';
import { SettingsCard } from './SettingsCard';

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
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function formatAbn(value) {
  const digits = (value || '').replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 5) return `${digits.slice(0, 2)} ${digits.slice(2)}`;
  if (digits.length <= 8) return `${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5)}`;
  return `${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5, 8)} ${digits.slice(8)}`;
}

export function GeneralTab() {
  const { currentWorkspace, refresh } = useAuth();
  const settingsQ = useBusinessSettings(currentWorkspace?.id);
  const update = useUpdateBusinessSettings(currentWorkspace?.id);
  const logoInputRef = useRef(null);
  const [logoUploading, setLogoUploading] = useState(false);

  const { register, handleSubmit, control, reset, setValue, watch } = useForm({
    defaultValues: {
      business_name: '',
      abn: '',
      currency: 'AUD',
      timezone: 'Australia/Sydney',
      financial_year_start_month: '7',
      accounting_basis: 'accrual',
      default_invoice_due_days: 14,
      is_gst_registered: false,
      has_staff: false,
      business_address: '',
      business_phone: '',
      business_email: '',
      bank_account_name: '',
      bank_bsb: '',
      bank_account_number: '',
      bpay_biller_code: '',
      invoice_footer: '',
    },
  });

  // Hydrate the form when the query lands.
  useEffect(() => {
    const d = settingsQ.data;
    if (!d) return;
    reset({
      business_name: d.business_name || '',
      abn: formatAbn(d.abn || ''),
      currency: d.currency || 'AUD',
      timezone: d.timezone || 'Australia/Sydney',
      financial_year_start_month: String(d.financial_year_start_month || '7'),
      accounting_basis: d.accounting_basis || 'accrual',
      default_invoice_due_days: d.default_invoice_due_days ?? 14,
      is_gst_registered: !!d.is_gst_registered,
      has_staff: !!d.has_staff,
      business_address: d.business_address || '',
      business_phone: d.business_phone || '',
      business_email: d.business_email || '',
      bank_account_name: d.bank_account_name || '',
      bank_bsb: d.bank_bsb || '',
      bank_account_number: d.bank_account_number || '',
      bpay_biller_code: d.bpay_biller_code || '',
      invoice_footer: d.invoice_footer || '',
    });
  }, [settingsQ.data, reset]);

  useEffect(() => {
    if (settingsQ.isError) toast.error('Failed to load business settings');
  }, [settingsQ.isError]);

  const onSubmit = async (values) => {
    try {
      await update.mutateAsync({
        ...values,
        abn: values.abn.replace(/\s/g, ''),
        financial_year_start_month: Number(values.financial_year_start_month),
        default_invoice_due_days: Number(values.default_invoice_due_days),
      });
      toast.success('Business settings saved');
    } catch (err) {
      toast.error(err.message || 'Failed to save settings');
    }
  };

  const onPickLogo = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!ALLOWED_IMAGE_CONTENT_TYPES.includes(file.type)) {
      toast.error('Please choose a PNG, JPEG, or WebP image.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error('Image must be 5MB or smaller.');
      return;
    }

    setLogoUploading(true);
    try {
      const publicUrl = await uploadImage(file, 'workspace_logo', currentWorkspace?.id);
      await api('/workspaces/current', {
        method: 'PATCH',
        headers: { 'X-Workspace-Id': currentWorkspace?.id },
        body: { logo_url: publicUrl },
      });
      await refresh();
      toast.success('Workspace logo updated');
    } catch (err) {
      toast.error(err.message || 'Upload failed');
    } finally {
      setLogoUploading(false);
    }
  };

  const onRemoveLogo = async () => {
    setLogoUploading(true);
    try {
      await api('/workspaces/current', {
        method: 'PATCH',
        headers: { 'X-Workspace-Id': currentWorkspace?.id },
        body: { logo_url: null },
      });
      await refresh();
      toast.success('Workspace logo removed');
    } catch (err) {
      toast.error(err.message || 'Failed to remove logo');
    } finally {
      setLogoUploading(false);
    }
  };

  if (settingsQ.isLoading) {
    return (
      <Card className="p-12 flex items-center justify-center">
        <I.refresh size={20} className="text-slate-400 animate-spin" />
      </Card>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <SettingsCard title="Workspace" desc="How your business shows up across Elvera.">
        <div className="flex items-center gap-4 mb-4">
          <Avatar
            name={watch('business_name') || currentWorkspace?.name || 'Workspace'}
            src={currentWorkspace?.logo_url}
            size={64}
            className="rounded-xl"
          />
          <div>
            <input
              ref={logoInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={onPickLogo}
            />
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                type="button"
                disabled={logoUploading}
                onClick={() => logoInputRef.current?.click()}
              >
                {logoUploading ? 'Uploading…' : currentWorkspace?.logo_url ? 'Replace logo' : 'Upload logo'}
              </Button>
              {currentWorkspace?.logo_url && (
                <Button
                  size="sm"
                  variant="outline"
                  type="button"
                  disabled={logoUploading}
                  onClick={onRemoveLogo}
                >
                  Remove
                </Button>
              )}
            </div>
            <p className="text-[11px] text-slate-400 mt-1">PNG, JPEG or WebP · max 5MB · square crop</p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
        </div>
      </SettingsCard>

      <SettingsCard title="Regional" desc="Locale, currency, financial year and tax basis.">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <Label>Currency</Label>
            <Controller
              name="currency"
              control={control}
              render={({ field }) => (
                <NativeSelect
                  value={field.value}
                  onChange={(e) => field.onChange(e.target.value)}
                  className="mt-1.5"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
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
                <NativeSelect
                  value={field.value}
                  onChange={(e) => field.onChange(e.target.value)}
                  className="mt-1.5"
                >
                  {TIMEZONES.map((tz) => (
                    <option key={tz.value} value={tz.value}>
                      {tz.label}
                    </option>
                  ))}
                </NativeSelect>
              )}
            />
          </div>
          <div>
            <Label>Financial year start</Label>
            <Controller
              name="financial_year_start_month"
              control={control}
              render={({ field }) => (
                <NativeSelect
                  value={field.value}
                  onChange={(e) => field.onChange(e.target.value)}
                  className="mt-1.5"
                >
                  {MONTHS.map((m, i) => (
                    <option key={i + 1} value={String(i + 1)}>
                      {m}
                    </option>
                  ))}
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
                <NativeSelect
                  value={field.value}
                  onChange={(e) => field.onChange(e.target.value)}
                  className="mt-1.5"
                >
                  <option value="accrual">Accrual</option>
                  <option value="cash">Cash</option>
                </NativeSelect>
              )}
            />
          </div>
          <div>
            <Label htmlFor="default_invoice_due_days">Default invoice due days</Label>
            <Input
              id="default_invoice_due_days"
              type="number"
              min={0}
              max={365}
              {...register('default_invoice_due_days', { valueAsNumber: true })}
              className="mt-1.5"
            />
            <p className="text-xs text-slate-500 mt-1">
              Days after the invoice date before payment is due (0 = due on issue date).
            </p>
          </div>
        </div>
      </SettingsCard>

      <SettingsCard
        title="Invoicing & payments"
        desc="Shown on your tax invoices and PDFs — seller contact, bank/BPAY payment details and a footer note."
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2">
            <Label htmlFor="business_address">Business address</Label>
            <Textarea
              id="business_address"
              {...register('business_address')}
              placeholder={'41 Sackville Street\nCollingwood VIC 3066'}
              rows={2}
              className="mt-1.5"
            />
          </div>
          <div>
            <Label htmlFor="business_phone">Phone</Label>
            <Input
              id="business_phone"
              {...register('business_phone')}
              placeholder="+61 3 9417 2208"
              className="mt-1.5"
            />
          </div>
          <div>
            <Label htmlFor="business_email">Billing email</Label>
            <Input
              id="business_email"
              {...register('business_email')}
              placeholder="accounts@yourbusiness.com.au"
              className="mt-1.5"
            />
          </div>
        </div>

        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mt-5 mb-2">
          Bank transfer (EFT)
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2">
            <Label htmlFor="bank_account_name">Account name</Label>
            <Input
              id="bank_account_name"
              {...register('bank_account_name')}
              placeholder="Your Business Pty Ltd"
              className="mt-1.5"
            />
          </div>
          <div>
            <Label htmlFor="bank_bsb">BSB</Label>
            <Input id="bank_bsb" {...register('bank_bsb')} placeholder="063-018" className="mt-1.5" />
          </div>
          <div>
            <Label htmlFor="bank_account_number">Account number</Label>
            <Input
              id="bank_account_number"
              {...register('bank_account_number')}
              placeholder="1042 8857"
              className="mt-1.5"
            />
          </div>
          <div>
            <Label htmlFor="bpay_biller_code">BPAY biller code</Label>
            <Input
              id="bpay_biller_code"
              {...register('bpay_biller_code')}
              placeholder="294417"
              className="mt-1.5"
            />
            <p className="text-xs text-slate-500 mt-1">
              Optional. The invoice number is used as the BPAY reference.
            </p>
          </div>
        </div>

        <div className="mt-4">
          <Label htmlFor="invoice_footer">Invoice footer note</Label>
          <Textarea
            id="invoice_footer"
            {...register('invoice_footer')}
            placeholder="Thank you for your business. Net 14 from the issue date; goods remain our property until paid in full."
            rows={2}
            className="mt-1.5"
          />
        </div>
      </SettingsCard>

      <SettingsCard title="Features" desc="Toggle modules to match how you run your business.">
        <Controller
          name="is_gst_registered"
          control={control}
          render={({ field }) => (
            <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
              <div>
                <p className="text-sm font-medium text-slate-900">GST registered</p>
                <p className="text-xs text-slate-500">Track GST and BAS lodgement.</p>
              </div>
              <Switch checked={field.value} onCheckedChange={field.onChange} />
            </div>
          )}
        />
        <div className="h-2" />
        <Controller
          name="has_staff"
          control={control}
          render={({ field }) => (
            <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
              <div>
                <p className="text-sm font-medium text-slate-900">Pay staff</p>
                <p className="text-xs text-slate-500">Enable payroll, super, and STP reporting.</p>
              </div>
              <Switch checked={field.value} onCheckedChange={field.onChange} />
            </div>
          )}
        />
      </SettingsCard>

      <div className="flex justify-end">
        <Button type="submit" disabled={update.isPending} variant="primary">
          {update.isPending ? 'Saving…' : 'Save changes'}
        </Button>
      </div>
    </form>
  );
}

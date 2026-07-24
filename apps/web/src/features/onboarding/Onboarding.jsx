import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { NativeSelect } from '@/components/ui/native-select';
import { Logo } from '@/components/ui/logo';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Sparkline } from '@/components/ui/sparkline';
import { I } from '@/components/ui/icon';
import { cn } from '@/lib/cn';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';

const slugify = (name) =>
  (name || 'your-business')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'your-business';

const CURRENCY_SYMBOLS = { AUD: '$', USD: '$', NZD: '$', EUR: '€', GBP: '£' };
const sym = (code) => CURRENCY_SYMBOLS[code] || '$';

export function Onboarding() {
  const navigate = useNavigate();
  const { refresh } = useAuth();
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    business_name: '',
    abn: '',
    currency: 'AUD',
    timezone: 'Australia/Sydney',
    accounting_basis: 'accrual',
    is_gst_registered: true,
    has_staff: false,
  });

  const update = (field, value) => setFormData((prev) => ({ ...prev, [field]: value }));

  const formatAbn = useCallback((raw) => {
    const digits = raw.replace(/\D/g, '').slice(0, 11);
    const parts = [digits.slice(0, 2), digits.slice(2, 5), digits.slice(5, 8), digits.slice(8, 11)];
    return parts.filter(Boolean).join(' ');
  }, []);

  const handleAbnChange = (e) => update('abn', formatAbn(e.target.value));

  const abnDigits = formData.abn.replace(/\D/g, '');
  const abnValid = abnDigits.length === 11;
  const abnTouched = abnDigits.length > 0;

  const previewName = formData.business_name.trim() || 'Your business';
  const previewSlug = slugify(formData.business_name);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.business_name.trim()) return;
    setError('');
    setIsSubmitting(true);
    try {
      await api('/workspaces', { method: 'POST', body: formData });
      await refresh();
      navigate('/get-started');
    } catch (err) {
      setError(err.message);
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 grid grid-cols-1 lg:grid-cols-2 bg-white overflow-y-auto">
      {/* Left — form */}
      <div className="px-6 lg:px-8 py-8 flex flex-col">
        <div className="flex items-center gap-2.5 mb-10">
          <Logo size={32} />
          <span className="text-lg font-semibold">ElveraOne</span>
        </div>

        <form onSubmit={handleSubmit} className="max-w-md w-full mx-auto my-auto">
          <p className="text-xs uppercase tracking-wider text-slate-400 font-semibold">Step 1 of 1</p>
          <h2 className="text-3xl font-bold text-slate-900 mt-2">Tell us about your business</h2>
          <p className="text-sm text-slate-500 mt-2">
            We'll create your workspace and pre-fill sensible defaults.
          </p>

          {error && (
            <div className="mt-5 p-3 rounded-lg bg-red-50 border border-red-100 flex items-start gap-2.5">
              <I.alertCircle size={16} className="text-red-500 mt-0.5 shrink-0" />
              <p className="text-sm text-red-600 leading-snug">{error}</p>
            </div>
          )}

          <div className="space-y-4 mt-6">
            <div>
              <Label htmlFor="business_name">Business name</Label>
              <Input
                id="business_name"
                value={formData.business_name}
                onChange={(e) => update('business_name', e.target.value)}
                placeholder="Northstar Goods"
                className="mt-1.5"
                autoFocus
              />
            </div>

            <div>
              <Label htmlFor="abn">
                ABN <span className="text-slate-400 text-xs">(optional)</span>
              </Label>
              <div className="relative mt-1.5">
                <Input
                  id="abn"
                  value={formData.abn}
                  onChange={handleAbnChange}
                  placeholder="XX XXX XXX XXX"
                  maxLength={14}
                  inputMode="numeric"
                  className={cn(
                    'pr-9',
                    abnTouched && !abnValid && 'border-red-300 focus:ring-red-500/10 focus:border-red-400',
                    abnValid && 'border-emerald-300 focus:ring-emerald-500/10 focus:border-emerald-400',
                  )}
                />
                {abnTouched && (
                  <div className="absolute right-3 top-1/2 -translate-y-1/2">
                    {abnValid ? (
                      <I.checkCircle size={16} className="text-emerald-500" />
                    ) : (
                      <I.x size={16} className="text-red-400" />
                    )}
                  </div>
                )}
              </div>
              {abnTouched && !abnValid && <p className="text-xs text-red-500 mt-1">ABN must be 11 digits</p>}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Currency</Label>
                <NativeSelect
                  value={formData.currency}
                  onChange={(e) => update('currency', e.target.value)}
                  className="mt-1.5"
                >
                  <option value="AUD">AUD ($)</option>
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                  <option value="NZD">NZD ($)</option>
                </NativeSelect>
              </div>
              <div>
                <Label>Timezone</Label>
                <NativeSelect
                  value={formData.timezone}
                  onChange={(e) => update('timezone', e.target.value)}
                  className="mt-1.5"
                >
                  <option value="Australia/Sydney">Sydney</option>
                  <option value="Australia/Melbourne">Melbourne</option>
                  <option value="Australia/Brisbane">Brisbane</option>
                  <option value="Australia/Perth">Perth</option>
                  <option value="America/New_York">New York</option>
                  <option value="America/Los_Angeles">Los Angeles</option>
                  <option value="Europe/London">London</option>
                </NativeSelect>
              </div>
            </div>

            <div>
              <Label>Accounting basis</Label>
              <NativeSelect
                value={formData.accounting_basis}
                onChange={(e) => update('accounting_basis', e.target.value)}
                className="mt-1.5"
              >
                <option value="accrual">Accrual basis</option>
                <option value="cash">Cash basis</option>
              </NativeSelect>
              <p className="text-xs text-slate-500 mt-1">
                {formData.accounting_basis === 'cash'
                  ? 'Revenue/expenses recorded when cash is received/paid.'
                  : 'Revenue/expenses recorded when earned/incurred.'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
              <label className="flex items-center gap-2.5 p-3 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50">
                <Checkbox
                  checked={formData.is_gst_registered}
                  onCheckedChange={(v) => update('is_gst_registered', v)}
                />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900">GST registered</p>
                  <p className="text-xs text-slate-500">Track GST and BAS</p>
                </div>
              </label>
              <label className="flex items-center gap-2.5 p-3 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50">
                <Checkbox checked={formData.has_staff} onCheckedChange={(v) => update('has_staff', v)} />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900">Pay staff</p>
                  <p className="text-xs text-slate-500">Payroll & super</p>
                </div>
              </label>
            </div>

            <Button
              type="submit"
              size="lg"
              disabled={!formData.business_name.trim() || isSubmitting}
              className="w-full mt-2"
            >
              {isSubmitting ? (
                'Creating workspace…'
              ) : (
                <>
                  Create workspace <I.arrowRight size={14} />
                </>
              )}
            </Button>
          </div>
        </form>

        <p className="text-xs text-slate-400 text-center mt-6">SOC 2 Type II · ISO 27001 · ATO-compliant</p>
      </div>

      {/* Right — live preview (3 overlapping windows) */}
      <div
        className="hidden lg:block relative overflow-hidden p-10"
        style={{ background: 'linear-gradient(135deg, oklch(0.95 0.02 250), oklch(0.92 0.04 260))' }}
      >
        <div className="absolute inset-0 grid-bg opacity-50" />

        <div className="relative h-full flex items-center justify-center">
          <div className="relative w-full max-w-md">
            {/* Top-right floating — Team members */}
            <div className="absolute -top-12 -right-10 w-52 bg-white rounded-xl shadow-xl border border-slate-200 p-3.5 rotate-[7deg] z-0">
              <div className="flex items-center justify-between mb-2">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Team</p>
                <Badge tone="green" size="xs">
                  Online
                </Badge>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex -space-x-2">
                  <Avatar name={previewName} size={26} className="ring-2 ring-white" />
                  <Avatar name="Maya Chen" size={26} className="ring-2 ring-white" />
                  <Avatar name="Daniel Ortega" size={26} className="ring-2 ring-white" />
                </div>
                <p className="text-[11px] text-slate-600">
                  <span className="font-semibold text-slate-900">3</span> members
                </p>
              </div>
            </div>

            {/* Bottom-left floating — Bank connected pill */}
            <div className="absolute -bottom-14 -left-10 w-56 bg-white rounded-xl shadow-xl border border-slate-200 p-3 -rotate-[8deg] z-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                  <I.bank size={16} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-semibold text-slate-900 truncate">NAB Business</p>
                  <p className="text-[10px] text-slate-400">Synced just now</p>
                </div>
                <p className="text-xs font-bold text-slate-900 tabular-nums">{sym(formData.currency)}48.2K</p>
              </div>
            </div>

            {/* Back window — Setup tasks */}
            <div className="absolute -top-10 -left-14 w-56 bg-white rounded-xl shadow-xl border border-slate-200 p-4 -rotate-[6deg] z-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-2">Setup</p>
              <div className="space-y-1.5">
                {[
                  { l: 'Add business details', done: true },
                  { l: 'Connect your bank', done: false },
                  { l: 'Send first invoice', done: false },
                  ...(formData.is_gst_registered ? [{ l: 'Set up BAS', done: false }] : []),
                ].map((t) => (
                  <div key={t.l} className="flex items-center gap-2 text-[11px]">
                    <div
                      className={cn(
                        'w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0',
                        t.done ? 'bg-emerald-500 border-emerald-500' : 'border-slate-300',
                      )}
                    >
                      {t.done && <I.check size={9} className="text-white" />}
                    </div>
                    <span className={t.done ? 'text-slate-400 line-through' : 'text-slate-700'}>{t.l}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Main window — Workspace dashboard */}
            <div className="relative z-10 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-2">
                <div className="flex gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-red-400" />
                  <div className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                </div>
                <p className="ml-2 text-xs text-slate-400 truncate">elveraone.com/{previewSlug}</p>
              </div>
              <div className="p-5 space-y-3">
                <div className="flex items-center gap-3">
                  <Avatar name={previewName} size={36} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold text-slate-900 truncate">{previewName}</p>
                      <Badge tone="amber" size="xs">
                        Trial
                      </Badge>
                    </div>
                    <p className="text-[10px] text-slate-400 truncate">
                      {formData.currency}
                      {formData.is_gst_registered && ' · GST'}
                      {formData.has_staff && ' · Payroll'}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { l: 'Revenue', v: `${sym(formData.currency)}42.1K` },
                    { l: 'Expenses', v: `${sym(formData.currency)}28.7K` },
                    { l: 'Profit', v: `${sym(formData.currency)}13.4K` },
                  ].map((s) => (
                    <div key={s.l} className="bg-slate-50 rounded-lg p-2.5">
                      <p className="text-[10px] text-slate-400">{s.l}</p>
                      <p className="text-sm font-bold text-slate-900 mt-0.5 tabular-nums">{s.v}</p>
                    </div>
                  ))}
                </div>
                <div className="h-20 rounded-lg bg-gradient-to-br from-blue-50 to-emerald-50 flex items-end p-3 overflow-hidden">
                  <Sparkline
                    points={[2, 3, 2, 4, 3, 5, 4, 6, 5, 7, 6, 8, 7, 9]}
                    color="#0ea5e9"
                    width={300}
                    height={50}
                  />
                </div>
              </div>
            </div>

            {/* Front window — Activity ping */}
            <div className="absolute -bottom-10 -right-12 w-60 bg-white rounded-xl shadow-2xl border border-slate-200 p-3.5 rotate-[5deg] z-20">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <I.checkCircle size={16} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-slate-900 truncate">Invoice INV-1042 paid</p>
                  <p className="text-[10px] text-slate-400">Atlas Coffee · 2m ago</p>
                </div>
                <p className="text-xs font-bold text-emerald-600 tabular-nums">
                  +{sym(formData.currency)}1.2K
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

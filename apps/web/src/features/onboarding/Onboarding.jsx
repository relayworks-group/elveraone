import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, ArrowRight, Loader2, AlertCircle, Check, X } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { api } from '@/lib/api';

export function Onboarding() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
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

  useEffect(() => {
    api('/auth/me')
      .then((res) => {
        if (res.data.memberships.length > 0) navigate('/get-started');
        else setLoading(false);
      })
      .catch(() => navigate('/login'));
  }, [navigate]);

  const update = (field, value) => setFormData((prev) => ({ ...prev, [field]: value }));

  // ABN formatting: XX XXX XXX XXX (11 digits)
  const formatAbn = useCallback((raw) => {
    const digits = raw.replace(/\D/g, '').slice(0, 11);
    const parts = [digits.slice(0, 2), digits.slice(2, 5), digits.slice(5, 8), digits.slice(8, 11)];
    return parts.filter(Boolean).join(' ');
  }, []);

  const handleAbnChange = (e) => {
    const formatted = formatAbn(e.target.value);
    update('abn', formatted);
  };

  const abnDigits = formData.abn.replace(/\D/g, '');
  const abnValid = abnDigits.length === 11;
  const abnTouched = abnDigits.length > 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.business_name.trim()) return;
    setError('');
    setIsSubmitting(true);
    try {
      await api('/workspaces', { method: 'POST', body: formData });
      navigate('/get-started');
    } catch (err) {
      setError(err.message);
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="fixed inset-0 bg-gradient-to-br from-black via-slate-900 to-black flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-gradient-to-br from-black via-slate-900 to-black overflow-y-auto">
      <div className="flex items-center justify-center min-h-full p-6">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="flex items-center justify-center gap-3 mb-8">
          <img src="/logo.jpg" alt="ElveraOne Logo" className="w-12 h-12 rounded-xl shadow-lg object-cover" />
          <span className="text-3xl font-bold text-white">ElveraOne</span>
        </div>

        <Card className="shadow-[0_8px_30px_rgba(0,0,0,.12)]">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl">Set Up Your Business</CardTitle>
            <p className="text-slate-500 mt-2">Start your 30-day free trial &bull; $29/month after</p>
          </CardHeader>
          <CardContent>
            {error && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-100 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0" />
                <p className="text-sm text-red-600">{error}</p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="business_name">Business Name *</Label>
                  <div className="relative mt-1">
                    <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                    <Input
                      id="business_name"
                      value={formData.business_name}
                      onChange={(e) => update('business_name', e.target.value)}
                      placeholder="Your Business Name"
                      className="pl-10"
                      autoFocus
                    />
                  </div>
                </div>
                <div>
                  <Label>ABN (Optional)</Label>
                  <div className="relative mt-1">
                    <Input
                      value={formData.abn}
                      onChange={handleAbnChange}
                      placeholder="XX XXX XXX XXX"
                      maxLength={14}
                      inputMode="numeric"
                      className={abnTouched && !abnValid ? 'pr-8 border-red-300 focus:ring-red-500/10 focus:border-red-400' : abnValid ? 'pr-8 border-green-300 focus:ring-green-500/10 focus:border-green-400' : ''}
                    />
                    {abnTouched && (
                      <div className="absolute right-3 top-1/2 -translate-y-1/2">
                        {abnValid
                          ? <Check className="w-4 h-4 text-green-500" />
                          : <X className="w-4 h-4 text-red-400" />
                        }
                      </div>
                    )}
                  </div>
                  {abnTouched && !abnValid && (
                    <p className="text-xs text-red-500 mt-1">ABN must be 11 digits</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Currency</Label>
                  <Select value={formData.currency} onValueChange={(v) => update('currency', v)}>
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="AUD">AUD ($)</SelectItem>
                      <SelectItem value="USD">USD ($)</SelectItem>
                      <SelectItem value="EUR">EUR (€)</SelectItem>
                      <SelectItem value="GBP">GBP (£)</SelectItem>
                      <SelectItem value="NZD">NZD ($)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Timezone</Label>
                  <Select value={formData.timezone} onValueChange={(v) => update('timezone', v)}>
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Australia/Sydney">Sydney</SelectItem>
                      <SelectItem value="Australia/Melbourne">Melbourne</SelectItem>
                      <SelectItem value="Australia/Brisbane">Brisbane</SelectItem>
                      <SelectItem value="Australia/Perth">Perth</SelectItem>
                      <SelectItem value="America/New_York">New York</SelectItem>
                      <SelectItem value="America/Los_Angeles">Los Angeles</SelectItem>
                      <SelectItem value="Europe/London">London</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label>Accounting Basis</Label>
                <Select value={formData.accounting_basis} onValueChange={(v) => update('accounting_basis', v)}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="accrual">Accrual Basis</SelectItem>
                    <SelectItem value="cash">Cash Basis</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-slate-500 mt-1">
                  {formData.accounting_basis === 'cash'
                    ? 'Revenue/expenses recorded when cash is received/paid'
                    : 'Revenue/expenses recorded when earned/incurred'}
                </p>
              </div>

              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                  <div>
                    <Label className="text-sm font-medium">GST Registered</Label>
                    <p className="text-xs text-slate-500">Enable GST tracking and BAS</p>
                  </div>
                  <Switch
                    checked={formData.is_gst_registered}
                    onCheckedChange={(v) => update('is_gst_registered', v)}
                  />
                </div>
                <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                  <div>
                    <Label className="text-sm font-medium">Staff Members</Label>
                    <p className="text-xs text-slate-500">Enable payroll features</p>
                  </div>
                  <Switch
                    checked={formData.has_staff}
                    onCheckedChange={(v) => update('has_staff', v)}
                  />
                </div>
              </div>

              <div className="pt-4">
                <Button
                  type="submit"
                  disabled={!formData.business_name.trim() || isSubmitting}
                  className="w-full bg-black hover:bg-slate-800 text-white"
                  size="lg"
                >
                  {isSubmitting ? (
                    <><Loader2 className="w-5 h-5 animate-spin" /> Setting up...</>
                  ) : (
                    <>Start Free Trial <ArrowRight className="w-5 h-5" /></>
                  )}
                </Button>
              </div>

             
            </form>
          </CardContent>
        </Card>
      </div>
      </div>
    </div>
  );
}

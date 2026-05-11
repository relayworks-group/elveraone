import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { toast } from 'sonner';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PasswordInput } from '@/components/ui/password-input';
import { I } from '@/components/ui/icon';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';

export function MfaSettings() {
  const { user, refresh } = useAuth();
  const mfaEnabled = user?.mfa_enabled;

  const [step, setStep] = useState('idle'); // idle | setup | verify | recovery | disable
  const [secret, setSecret] = useState('');
  const [uri, setUri] = useState('');
  const [code, setCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState([]);
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSetup = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await api('/auth/mfa/setup', { method: 'POST' });
      setSecret(res.data.secret);
      setUri(res.data.uri);
      setStep('setup');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api('/auth/mfa/verify', { method: 'POST', body: { code: code.trim() } });
      setRecoveryCodes(res.data.recovery_codes);
      setStep('recovery');
      await refresh();
      toast.success('Two-factor authentication enabled');
    } catch (err) {
      setError(err.message || 'Invalid code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleDisable = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api('/auth/mfa/disable', { method: 'POST', body: { password } });
      await refresh();
      setStep('idle');
      setPassword('');
      toast.success('Two-factor authentication disabled');
    } catch (err) {
      setError(err.message || 'Incorrect password.');
    } finally {
      setLoading(false);
    }
  };

  const copyRecoveryCodes = () => {
    navigator.clipboard.writeText(recoveryCodes.join('\n'));
    toast.success('Recovery codes copied to clipboard');
  };

  if (step === 'recovery') {
    return (
      <Card className="p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
            <I.shieldCheck size={20} />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900">Save your recovery codes</h3>
            <p className="text-sm text-slate-500">Store these somewhere safe — each works once if you lose your authenticator.</p>
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 mb-4">
          <div className="grid grid-cols-2 gap-2">
            {recoveryCodes.map((c, i) => (
              <code key={i} className="text-sm font-mono text-slate-700 bg-white px-2 py-1 rounded border border-slate-100">
                {c}
              </code>
            ))}
          </div>
        </div>

        <div className="flex gap-2">
          <Button variant="outline" onClick={copyRecoveryCodes}>
            <I.copy size={14} /> Copy codes
          </Button>
          <Button
            onClick={() => {
              setStep('idle'); setCode(''); setSecret(''); setUri(''); setRecoveryCodes([]);
            }}
          >
            Done
          </Button>
        </div>
      </Card>
    );
  }

  if (step === 'setup') {
    return (
      <Card className="p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600">
            <I.shieldCheck size={20} />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900">Set up two-factor authentication</h3>
            <p className="text-sm text-slate-500">Scan the QR code with your authenticator app.</p>
          </div>
        </div>

        <div className="flex flex-col items-center mb-6">
          <div className="bg-white p-4 rounded-lg border border-slate-200 mb-4">
            <QRCodeSVG value={uri} size={180} />
          </div>
          <div className="text-center">
            <p className="text-xs text-slate-500 mb-1">Or enter this key manually:</p>
            <code className="text-sm font-mono text-slate-700 bg-slate-50 px-3 py-1.5 rounded border border-slate-200 select-all">
              {secret}
            </code>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-100 flex items-start gap-2.5">
            <I.alertCircle size={16} className="text-red-500 mt-0.5 shrink-0" />
            <p className="text-sm text-red-600 leading-snug">{error}</p>
          </div>
        )}

        <form onSubmit={handleVerify} className="space-y-4">
          <div>
            <Label htmlFor="verify-code">Enter the 6-digit code to verify</Label>
            <Input
              id="verify-code"
              type="text"
              placeholder="000000"
              className="mt-1.5 text-center text-lg tracking-widest max-w-[200px]"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              autoFocus
            />
          </div>
          <div className="flex gap-2">
            <Button type="submit" disabled={loading || !code.trim()}>
              {loading ? 'Verifying…' : 'Verify & enable'}
            </Button>
            <Button type="button" variant="outline" onClick={() => { setStep('idle'); setError(''); }}>
              Cancel
            </Button>
          </div>
        </form>
      </Card>
    );
  }

  if (step === 'disable') {
    return (
      <Card className="p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center text-red-600">
            <I.alertTri size={20} />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900">Disable two-factor authentication</h3>
            <p className="text-sm text-slate-500">Enter your password to confirm.</p>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-100 flex items-start gap-2.5">
            <I.alertCircle size={16} className="text-red-500 mt-0.5 shrink-0" />
            <p className="text-sm text-red-600 leading-snug">{error}</p>
          </div>
        )}

        <form onSubmit={handleDisable} className="space-y-4">
          <div>
            <Label htmlFor="disable-password">Password</Label>
            <div className="mt-1.5">
              <PasswordInput
                id="disable-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoFocus
              />
            </div>
          </div>
          <div className="flex gap-2">
            <Button type="submit" variant="destructive" disabled={loading || !password}>
              {loading ? 'Disabling…' : 'Disable MFA'}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => { setStep('idle'); setError(''); setPassword(''); }}
            >
              Cancel
            </Button>
          </div>
        </form>
      </Card>
    );
  }

  return (
    <Card className="p-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              mfaEnabled ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-400'
            }`}
          >
            <I.shieldCheck size={20} />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-slate-900">Two-factor authentication</h3>
            <p className="text-sm text-slate-500">
              {mfaEnabled
                ? 'Your account is protected with an authenticator app.'
                : 'Add an extra layer of security to your account.'}
            </p>
          </div>
        </div>
        <div className="shrink-0">
          {mfaEnabled ? (
            <Button variant="outline" onClick={() => { setStep('disable'); setError(''); }}>
              Disable
            </Button>
          ) : (
            <Button variant="primary" onClick={handleSetup} disabled={loading}>
              {loading ? 'Loading…' : 'Set up'}
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}

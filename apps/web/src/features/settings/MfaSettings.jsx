import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Shield, ShieldCheck, ShieldOff, Copy, Loader2, AlertCircle } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PasswordInput } from '@/components/ui/password-input';
import { api } from '@/lib/api';
import { toast } from 'sonner';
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

  // Recovery codes display after setup
  if (step === 'recovery') {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-full bg-green-50 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900">Save your recovery codes</h3>
              <p className="text-sm text-slate-500">Store these codes in a safe place. Each can be used once if you lose access to your authenticator.</p>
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
            <Button variant="outline" onClick={copyRecoveryCodes} className="gap-2">
              <Copy className="w-4 h-4" /> Copy codes
            </Button>
            <Button onClick={() => { setStep('idle'); setCode(''); setSecret(''); setUri(''); setRecoveryCodes([]); }}>
              Done
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Setup flow — show QR code and verification input
  if (step === 'setup') {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center">
              <Shield className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900">Set up two-factor authentication</h3>
              <p className="text-sm text-slate-500">Scan the QR code with your authenticator app</p>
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
              <AlertCircle className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0" />
              <p className="text-sm text-red-600 leading-snug">{error}</p>
            </div>
          )}

          <form onSubmit={handleVerify} className="space-y-4">
            <div>
              <Label htmlFor="verify-code" className="text-slate-700">Enter the 6-digit code to verify</Label>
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
                {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Verifying...</> : 'Verify & Enable'}
              </Button>
              <Button type="button" variant="outline" onClick={() => { setStep('idle'); setError(''); }}>
                Cancel
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    );
  }

  // Disable flow
  if (step === 'disable') {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center">
              <ShieldOff className="w-5 h-5 text-red-600" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900">Disable two-factor authentication</h3>
              <p className="text-sm text-slate-500">Enter your password to confirm</p>
            </div>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-100 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0" />
              <p className="text-sm text-red-600 leading-snug">{error}</p>
            </div>
          )}

          <form onSubmit={handleDisable} className="space-y-4">
            <div>
              <Label htmlFor="disable-password" className="text-slate-700">Password</Label>
              <PasswordInput
                id="disable-password"
                placeholder="Enter your password"
                className="mt-1.5"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoFocus
              />
            </div>
            <div className="flex gap-2">
              <Button type="submit" variant="destructive" disabled={loading || !password}>
                {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Disabling...</> : 'Disable MFA'}
              </Button>
              <Button type="button" variant="outline" onClick={() => { setStep('idle'); setError(''); setPassword(''); }}>
                Cancel
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    );
  }

  // Idle state — show status
  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-full flex items-center justify-center ${mfaEnabled ? 'bg-green-50' : 'bg-slate-50'}`}>
              {mfaEnabled
                ? <ShieldCheck className="w-5 h-5 text-green-600" />
                : <Shield className="w-5 h-5 text-slate-400" />
              }
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900">Two-factor authentication</h3>
              <p className="text-sm text-slate-500">
                {mfaEnabled
                  ? 'Your account is protected with an authenticator app'
                  : 'Add an extra layer of security to your account'}
              </p>
            </div>
          </div>
          <div>
            {mfaEnabled ? (
              <Button variant="outline" onClick={() => { setStep('disable'); setError(''); }}>
                Disable
              </Button>
            ) : (
              <Button onClick={handleSetup} disabled={loading}>
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Set Up'}
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

import { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { toast } from 'sonner';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { PasswordInput } from '@/components/ui/password-input';
import { Modal } from '@/components/ui/modal';
import { I } from '@/components/ui/icon';
import { cn } from '@/lib/cn';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';

const SETUP_STEPS = ['Scan', 'Verify', 'Backup'];

function CodeInput({ value, onChange, onComplete }) {
  const refs = useRef([]);

  const setDigit = (i, v) => {
    if (!/^\d?$/.test(v)) return;
    const next = [...value];
    next[i] = v;
    onChange(next);
    if (v && i < 5) refs.current[i + 1]?.focus();
    if (v && i === 5 && next.every((d) => d)) onComplete?.(next.join(''));
  };

  const onKey = (i, e) => {
    if (e.key === 'Backspace' && !value[i] && i > 0) refs.current[i - 1]?.focus();
  };

  const onPaste = (e) => {
    const text = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6);
    if (text.length === 6) {
      onChange(text.split(''));
      onComplete?.(text);
    }
  };

  return (
    <div className="flex gap-2 justify-center" onPaste={onPaste}>
      {value.map((v, i) => (
        <input
          key={i}
          ref={(el) => (refs.current[i] = el)}
          value={v}
          onChange={(e) => setDigit(i, e.target.value)}
          onKeyDown={(e) => onKey(i, e)}
          maxLength={1}
          inputMode="numeric"
          autoFocus={i === 0}
          className="w-12 h-14 text-center text-xl font-semibold bg-white border border-slate-200 rounded-lg shadow-sm focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
        />
      ))}
    </div>
  );
}

function CopyButton({ value, label = 'Copy', size = 'sm', variant = 'outline', className }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error('Copy failed');
    }
  };

  return (
    <Button type="button" size={size} variant={variant} onClick={handleCopy} className={className}>
      {copied ? <I.check size={14} /> : <I.copy size={14} />}
      {copied ? 'Copied' : label}
    </Button>
  );
}

function SetupSteps({ secret, uri, onClose, onEnabled }) {
  const [step, setStep] = useState(0); // 0 scan, 1 verify, 2 backup
  const [code, setCode] = useState(['', '', '', '', '', '']);
  const [recoveryCodes, setRecoveryCodes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleVerify = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await api('/auth/mfa/verify', {
        method: 'POST',
        body: { code: code.join('').trim() },
      });
      setRecoveryCodes(res.data.recovery_codes);
      setStep(2);
      await onEnabled?.();
      toast.success('Two-factor authentication enabled');
    } catch (err) {
      setError(err.message || 'Invalid code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const downloadCodes = () => {
    const blob = new Blob([recoveryCodes.join('\n')], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'elvera-recovery-codes.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      {/* Step progress */}
      <div className="flex gap-1.5 mb-5 -mt-1">
        {SETUP_STEPS.map((_, i) => (
          <div
            key={i}
            className={cn(
              'flex-1 h-1 rounded-full transition-colors',
              i <= step ? 'bg-slate-900' : 'bg-slate-200',
            )}
          />
        ))}
      </div>

      {step === 0 && (
        <div>
          <p className="text-sm text-slate-600 leading-relaxed">
            Scan this QR code with an authenticator app like Google Authenticator, 1Password, or Authy.
          </p>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 mt-4 flex flex-col items-center">
            <div className="w-44 h-44 bg-white border border-slate-200 rounded-lg p-2 flex items-center justify-center">
              <QRCodeSVG value={uri} size={160} />
            </div>
            <p className="text-[11px] text-slate-500 mt-3">Or enter this key manually:</p>
            <div className="flex items-center gap-2 mt-1.5 max-w-full">
              <code className="text-[11px] font-mono text-slate-700 bg-white border border-slate-200 px-2.5 py-1 rounded select-all truncate">
                {secret}
              </code>
              <CopyButton value={secret} label="Copy" />
            </div>
          </div>

          <div className="flex gap-2 mt-5">
            <Button variant="outline" className="flex-1" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="primary" className="flex-1" onClick={() => setStep(1)}>
              Next <I.arrowRight size={14} />
            </Button>
          </div>
        </div>
      )}

      {step === 1 && (
        <div>
          <p className="text-sm text-slate-600 leading-relaxed">
            Enter the 6-digit code from your authenticator app.
          </p>

          {error && (
            <div className="my-4 p-3 rounded-lg bg-red-50 border border-red-100 flex items-start gap-2.5">
              <I.alertCircle size={16} className="text-red-500 mt-0.5 shrink-0" />
              <p className="text-sm text-red-600 leading-snug">{error}</p>
            </div>
          )}

          <div className="mt-5">
            <CodeInput value={code} onChange={setCode} onComplete={() => {}} />
          </div>

          <div className="flex gap-2 mt-5">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => {
                setStep(0);
                setError('');
              }}
            >
              Back
            </Button>
            <Button
              variant="primary"
              className="flex-1"
              disabled={loading || code.some((c) => !c)}
              onClick={handleVerify}
            >
              {loading ? 'Verifying…' : 'Verify & enable'}
            </Button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div>
          <div className="bg-emerald-50 border border-emerald-100 rounded-lg p-3 flex gap-2.5">
            <I.checkCircle size={16} className="text-emerald-600 mt-0.5 shrink-0" />
            <p className="text-xs text-emerald-700 leading-relaxed">
              Two-factor is now enabled. Save these backup codes somewhere safe — each one works once if you
              ever lose access to your authenticator.
            </p>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 mt-4 grid grid-cols-2 gap-x-6 gap-y-1.5 font-mono text-xs">
            {recoveryCodes.map((c) => (
              <div key={c} className="text-slate-700 select-all">
                {c}
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2 mt-3">
            <CopyButton value={recoveryCodes.join('\n')} label="Copy" className="flex-1" />
            <Button type="button" size="sm" variant="outline" onClick={downloadCodes} className="flex-1">
              <I.download size={14} /> Download
            </Button>
          </div>

          <Button variant="primary" className="w-full mt-5" onClick={onClose}>
            I've saved my codes
          </Button>
        </div>
      )}
    </>
  );
}

export function MfaSettings() {
  const { user, refresh } = useAuth();
  const mfaEnabled = user?.mfa_enabled;

  const [setupOpen, setSetupOpen] = useState(false);
  const [setupSecret, setSetupSecret] = useState('');
  const [setupUri, setSetupUri] = useState('');
  const [setupLoading, setSetupLoading] = useState(false);

  const [disableOpen, setDisableOpen] = useState(false);
  const [disablePassword, setDisablePassword] = useState('');
  const [disableError, setDisableError] = useState('');
  const [disableLoading, setDisableLoading] = useState(false);

  // Clean modal state when closed
  useEffect(() => {
    if (!setupOpen) {
      setSetupSecret('');
      setSetupUri('');
    }
  }, [setupOpen]);

  const handleSetup = async () => {
    setSetupLoading(true);
    try {
      const res = await api('/auth/mfa/setup', { method: 'POST' });
      setSetupSecret(res.data.secret);
      setSetupUri(res.data.uri);
      setSetupOpen(true);
    } catch (err) {
      toast.error(err.message || 'Could not start MFA setup');
    } finally {
      setSetupLoading(false);
    }
  };

  const closeDisable = () => {
    setDisableOpen(false);
    setDisablePassword('');
    setDisableError('');
  };

  const handleDisable = async (e) => {
    e?.preventDefault?.();
    setDisableError('');
    setDisableLoading(true);
    try {
      await api('/auth/mfa/disable', { method: 'POST', body: { password: disablePassword } });
      await refresh();
      closeDisable();
      toast.success('Two-factor authentication disabled');
    } catch (err) {
      setDisableError(err.message || 'Incorrect password.');
    } finally {
      setDisableLoading(false);
    }
  };

  return (
    <>
      <Card className="p-5 mb-4">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-sm font-semibold text-slate-900">Two-factor authentication</p>
              {mfaEnabled ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                  <I.shieldCheck size={12} /> Enabled
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full">
                  Not set up
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {mfaEnabled
                ? 'Authenticator app · backup codes saved when you set it up.'
                : 'Add an extra layer of security with an authenticator app.'}
            </p>
          </div>
          <div className="shrink-0 flex items-center gap-3 mt-1">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                mfaEnabled ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-400'
              }`}
            >
              <I.shieldCheck size={20} />
            </div>
            {mfaEnabled ? (
              <Button variant="outline" onClick={() => setDisableOpen(true)}>
                Disable
              </Button>
            ) : (
              <Button variant="primary" onClick={handleSetup} disabled={setupLoading}>
                {setupLoading ? 'Loading…' : 'Set up'}
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* Setup wizard */}
      <Modal
        open={setupOpen}
        onClose={() => setSetupOpen(false)}
        title="Set up two-factor"
        description="Follow the steps below to enable 2FA on this account."
        icon={<I.shieldCheck size={18} />}
        tone="blue"
      >
        {setupOpen && (
          <SetupSteps
            secret={setupSecret}
            uri={setupUri}
            onClose={() => setSetupOpen(false)}
            onEnabled={refresh}
          />
        )}
      </Modal>

      {/* Disable confirmation */}
      <Modal
        open={disableOpen}
        onClose={closeDisable}
        title="Disable two-factor authentication"
        description="Enter your password to confirm. After disabling, sign-in will only require your password."
        icon={<I.alertTri size={18} />}
        tone="red"
        footer={
          <>
            <Button variant="outline" onClick={closeDisable}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={disableLoading || !disablePassword}
              onClick={handleDisable}
            >
              {disableLoading ? 'Disabling…' : 'Disable 2FA'}
            </Button>
          </>
        }
      >
        {disableError && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-100 flex items-start gap-2.5">
            <I.alertCircle size={16} className="text-red-500 mt-0.5 shrink-0" />
            <p className="text-sm text-red-600 leading-snug">{disableError}</p>
          </div>
        )}
        <form onSubmit={handleDisable}>
          <Label htmlFor="disable-password">Current password</Label>
          <div className="mt-1.5">
            <PasswordInput
              id="disable-password"
              placeholder="Enter your password"
              value={disablePassword}
              onChange={(e) => setDisablePassword(e.target.value)}
              autoFocus
            />
          </div>
        </form>
      </Modal>
    </>
  );
}

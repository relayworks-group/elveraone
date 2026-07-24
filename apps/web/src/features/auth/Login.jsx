import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { LoginSchema } from '@elvera/shared';
import { Link, useNavigate } from 'react-router-dom';
import { useState, useEffect, useRef, useCallback } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { PasswordInput } from '@/components/ui/password-input';
import { I } from '@/components/ui/icon';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { SocialAuth } from './SocialAuth';

export function Login() {
  const navigate = useNavigate();
  const { login, mfaLogin } = useAuth();
  const [error, setError] = useState('');
  const [remember, setRemember] = useState(true);
  const [unverifiedEmail, setUnverifiedEmail] = useState('');
  const [resendStatus, setResendStatus] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const timerRef = useRef(null);
  const [mfaRequired, setMfaRequired] = useState(false);
  const [mfaUserId, setMfaUserId] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [mfaSubmitting, setMfaSubmitting] = useState(false);
  const [mfaError, setMfaError] = useState('');
  const [useRecoveryCode, setUseRecoveryCode] = useState(false);

  const startCooldown = useCallback(() => {
    setCooldown(12);
    setResendStatus('cooldown');
    timerRef.current = setInterval(() => {
      setCooldown((prev) => {
        if (prev <= 1) {
          clearInterval(timerRef.current);
          setResendStatus('');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(LoginSchema),
  });

  const onSubmit = async (data) => {
    setError('');
    setUnverifiedEmail('');
    setResendStatus('');
    try {
      const result = await login({ ...data, remember });

      if (result.mfa_required) {
        setMfaRequired(true);
        setMfaUserId(result.mfa_user_id);
        return;
      }

      if (!result.user.email_verified_at) {
        setUnverifiedEmail(data.email);
        return;
      }

      navigate('/');
    } catch (err) {
      if (err.status === 429) {
        setError('Too many login attempts. Please wait a minute and try again.');
      } else if (err.status === 423) {
        setError('Your account has been locked. Please contact support.');
      } else {
        setError(err.message);
      }
    }
  };

  const handleMfaSubmit = async (e) => {
    e.preventDefault();
    setMfaError('');
    setMfaSubmitting(true);
    try {
      await mfaLogin(mfaUserId, mfaCode.trim());
      navigate('/');
    } catch (err) {
      setMfaError(err.message || 'Invalid code. Please try again.');
    } finally {
      setMfaSubmitting(false);
    }
  };

  const handleResend = async () => {
    setResendStatus('sending');
    try {
      await api('/auth/resend-verification', { method: 'POST', body: { email: unverifiedEmail } });
      startCooldown();
    } catch {
      setResendStatus('');
    }
  };

  if (mfaRequired) {
    return (
      <Card className="p-6 shadow-xl border-0 shadow-black/5">
        <div className="text-center mb-6">
          <div className="mx-auto w-12 h-12 rounded-full bg-blue-50 flex items-center justify-center mb-3 text-blue-600">
            <I.shieldCheck size={24} />
          </div>
          <h2 className="text-xl font-semibold text-slate-900">Two-factor authentication</h2>
          <p className="text-sm text-slate-500 mt-1">
            {useRecoveryCode
              ? 'Enter one of your recovery codes'
              : 'Enter the 6-digit code from your authenticator app'}
          </p>
        </div>

        {mfaError && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-100 flex items-start gap-2.5">
            <I.alertCircle size={16} className="text-red-500 mt-0.5 shrink-0" />
            <p className="text-sm text-red-600 leading-snug">{mfaError}</p>
          </div>
        )}

        <form onSubmit={handleMfaSubmit} className="space-y-4">
          <div>
            <Label htmlFor="mfa-code">{useRecoveryCode ? 'Recovery code' : 'Authentication code'}</Label>
            <Input
              id="mfa-code"
              type="text"
              autoComplete="one-time-code"
              placeholder={useRecoveryCode ? 'xxxx-xxxx-xxxx' : '000000'}
              className="mt-1.5 text-center text-lg tracking-widest"
              value={mfaCode}
              onChange={(e) => setMfaCode(e.target.value)}
              autoFocus
            />
          </div>

          <Button type="submit" disabled={mfaSubmitting || !mfaCode.trim()} className="w-full">
            {mfaSubmitting ? (
              'Verifying…'
            ) : (
              <>
                Verify <I.arrowRight size={14} />
              </>
            )}
          </Button>
        </form>

        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={() => {
              setUseRecoveryCode(!useRecoveryCode);
              setMfaCode('');
              setMfaError('');
            }}
            className="text-sm text-slate-500 hover:text-slate-900 underline transition-colors"
          >
            {useRecoveryCode ? 'Use authenticator code instead' : 'Use recovery code instead'}
          </button>
        </div>
      </Card>
    );
  }

  return (
    <Card className="p-6 shadow-xl border-0 shadow-black/5">
      <div className="text-center mb-6">
        <h2 className="text-xl font-semibold text-slate-900">Welcome back</h2>
        <p className="text-sm text-slate-500 mt-1">Sign in to your ElveraOne workspace</p>
      </div>

      <SocialAuth />

      {unverifiedEmail && (
        <div className="mb-4 p-4 rounded-lg bg-amber-50 border border-amber-100">
          <div className="flex items-start gap-2.5">
            <I.mail size={16} className="text-amber-600 mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-medium text-amber-800">Email not verified</p>
              <p className="text-xs text-amber-700 mt-1">
                Please check your inbox for a verification link before continuing.
              </p>
              {resendStatus === 'cooldown' ? (
                <p className="text-xs text-emerald-600 font-medium mt-2">Email sent. Resend in {cooldown}s</p>
              ) : (
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resendStatus === 'sending'}
                  className="text-xs text-amber-800 font-medium underline hover:text-amber-900 mt-2 disabled:opacity-50"
                >
                  {resendStatus === 'sending' ? 'Sending…' : 'Resend verification email'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-100 flex items-start gap-2.5">
          <I.alertCircle size={16} className="text-red-500 mt-0.5 shrink-0" />
          <p className="text-sm text-red-600 leading-snug">{error}</p>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <Label htmlFor="email">Email address</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="name@company.com"
            className="mt-1.5"
            {...register('email')}
          />
          {errors.email && <p className="mt-1.5 text-xs text-red-500">{errors.email.message}</p>}
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <Label htmlFor="password">Password</Label>
            <Link
              to="/forgot-password"
              className="text-xs text-slate-500 hover:text-slate-900 transition-colors"
            >
              Forgot password?
            </Link>
          </div>
          <PasswordInput
            id="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            {...register('password')}
          />
          {errors.password && <p className="mt-1.5 text-xs text-red-500">{errors.password.message}</p>}
        </div>

        <Checkbox checked={remember} onCheckedChange={setRemember} label="Keep me signed in" />

        <Button type="submit" disabled={isSubmitting} className="w-full mt-2">
          {isSubmitting ? (
            'Signing in…'
          ) : (
            <>
              Sign in <I.arrowRight size={14} />
            </>
          )}
        </Button>
      </form>

      <p className="text-center text-sm text-slate-500 mt-6 pt-5 border-t border-slate-100">
        Don't have an account?{' '}
        <Link to="/register" className="text-slate-900 font-medium hover:underline">
          Create one
        </Link>
      </p>
    </Card>
  );
}

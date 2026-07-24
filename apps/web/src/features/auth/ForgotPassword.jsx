import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ForgotPasswordSchema } from '@elvera/shared';
import { Link } from 'react-router-dom';
import { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { I } from '@/components/ui/icon';
import { api } from '@/lib/api';
import { CheckInboxCard } from './CheckInbox';

const requestReset = (email) => api('/auth/forgot-password', { method: 'POST', body: { email } });

export function ForgotPassword() {
  const [error, setError] = useState('');
  const [sentEmail, setSentEmail] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(ForgotPasswordSchema),
  });

  const onSubmit = async (data) => {
    setError('');
    try {
      await requestReset(data.email);
      setSentEmail(data.email);
    } catch (err) {
      if (err.status === 429) {
        setError('Too many requests. Please wait a minute and try again.');
      } else {
        setError(err.message);
      }
    }
  };

  if (sentEmail) {
    return (
      <CheckInboxCard
        email={sentEmail}
        headline="Check your inbox"
        subline={
          <>
            If an account exists for <span className="font-medium text-slate-700">{sentEmail}</span>, we've
            sent a password reset link. It expires in 1 hour.
          </>
        }
        onResend={requestReset}
        resendLabel="resend the reset link"
      />
    );
  }

  return (
    <Card className="p-6 shadow-xl border-0 shadow-black/5">
      <div className="text-center mb-6">
        <h2 className="text-xl font-semibold text-slate-900">Reset your password</h2>
        <p className="text-sm text-slate-500 mt-1">Enter your email and we'll send a reset link.</p>
      </div>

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

        <Button type="submit" disabled={isSubmitting} className="w-full mt-2">
          {isSubmitting ? (
            'Sending…'
          ) : (
            <>
              Send reset link <I.arrowRight size={14} />
            </>
          )}
        </Button>
      </form>

      <Link
        to="/login"
        className="w-full block text-center text-sm text-slate-500 hover:text-slate-900 mt-5 transition-colors"
      >
        ← Back to sign in
      </Link>
    </Card>
  );
}

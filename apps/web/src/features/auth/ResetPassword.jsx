import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ResetPasswordSchema } from '@elvera/shared';
import { Link, useSearchParams } from 'react-router-dom';
import { useState } from 'react';
import { ArrowRight, Loader2, AlertCircle, CheckCircle2, ShieldCheck } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { PasswordInput } from '@/components/ui/password-input';
import { api } from '@/lib/api';

export function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(ResetPasswordSchema),
    defaultValues: { token },
  });

  const onSubmit = async (data) => {
    setError('');
    try {
      await api('/auth/reset-password', { method: 'POST', body: data });
      setSuccess(true);
    } catch (err) {
      if (err.status === 429) {
        setError('Too many requests. Please wait a minute and try again.');
      } else {
        setError(err.message);
      }
    }
  };

  if (!token) {
    return (
      <Card className="shadow-xl border-0 shadow-black/5">
        <CardContent className="p-6 text-center">
          <div className="mx-auto w-12 h-12 bg-red-50 rounded-full flex items-center justify-center mb-4">
            <AlertCircle className="w-6 h-6 text-red-500" />
          </div>
          <h2 className="text-lg font-semibold text-slate-900 mb-2">Invalid link</h2>
          <p className="text-sm text-slate-500 mb-6">This reset link is missing or invalid.</p>
          <Link to="/forgot-password">
            <Button variant="outline" className="w-full">Request a new link</Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  if (success) {
    return (
      <Card className="shadow-xl border-0 shadow-black/5">
        <CardContent className="p-6 text-center">
          <div className="mx-auto w-12 h-12 bg-green-50 rounded-full flex items-center justify-center mb-4">
            <CheckCircle2 className="w-6 h-6 text-green-500" />
          </div>
          <h2 className="text-lg font-semibold text-slate-900 mb-2">Password updated</h2>
          <p className="text-sm text-slate-500 mb-6 leading-relaxed">
            Your password has been reset. You can now sign in with your new password.
          </p>
          <Link to="/login">
            <Button className="w-full">
              Sign in <ArrowRight className="w-4 h-4" />
            </Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="shadow-xl border-0 shadow-black/5">
      <CardContent className="p-6">
        <div className="text-center mb-6">
          <div className="mx-auto w-10 h-10 bg-slate-100 rounded-full flex items-center justify-center mb-3">
            <ShieldCheck className="w-5 h-5 text-slate-600" />
          </div>
          <h2 className="text-lg font-semibold text-slate-900">Set new password</h2>
          <p className="text-sm text-slate-500 mt-1">Must be at least 8 characters</p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-100 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0" />
            <p className="text-sm text-red-600 leading-snug">{error}</p>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <input type="hidden" {...register('token')} />

          <div>
            <Label htmlFor="password" className="text-slate-700">New password</Label>
            <PasswordInput
              id="password"
              autoComplete="new-password"
              placeholder="Create a new password"
              className="mt-1.5"
              {...register('password')}
            />
            {errors.password && <p className="mt-1.5 text-xs text-red-500">{errors.password.message}</p>}
          </div>

          <Button type="submit" disabled={isSubmitting} className="w-full mt-2">
            {isSubmitting ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> Resetting...</>
            ) : (
              <>Reset password <ArrowRight className="w-4 h-4" /></>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

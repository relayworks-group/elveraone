import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { RegisterSchema } from '@elvera/shared';
import { Link, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PasswordInput } from '@/components/ui/password-input';
import { I } from '@/components/ui/icon';
import { cn } from '@/lib/cn';
import { api } from '@/lib/api';
import { SocialAuth } from './SocialAuth';

function PasswordStrength({ password = '' }) {
  if (!password) return null;
  const checks = [
    { label: '8+ characters', met: password.length >= 8 },
    { label: 'Uppercase', met: /[A-Z]/.test(password) },
    { label: 'Number', met: /\d/.test(password) },
  ];
  return (
    <div className="flex gap-3 mt-2">
      {checks.map(({ label, met }) => (
        <div key={label} className="flex items-center gap-1">
          <div className={cn('w-1.5 h-1.5 rounded-full', met ? 'bg-emerald-500' : 'bg-slate-300')} />
          <span className={cn('text-[11px]', met ? 'text-emerald-600' : 'text-slate-400')}>{label}</span>
        </div>
      ))}
    </div>
  );
}

export function Register() {
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(RegisterSchema),
  });
  const password = watch('password', '');

  const onSubmit = async (data) => {
    setError('');
    try {
      await api('/auth/register', { method: 'POST', body: data });
      navigate(`/verify?email=${encodeURIComponent(data.email)}`, { replace: true });
    } catch (err) {
      if (err.status === 429) {
        setError('Too many requests. Please wait a minute and try again.');
      } else {
        setError(err.message);
      }
    }
  };

  return (
    <Card className="p-6 shadow-xl border-0 shadow-black/5">
      <div className="text-center mb-6">
        <h2 className="text-xl font-semibold text-slate-900">Create your account</h2>
        <p className="text-sm text-slate-500 mt-1">Start your 30-day free trial · No credit card</p>
      </div>

      <SocialAuth />

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-100 flex items-start gap-2.5">
          <I.alertCircle size={16} className="text-red-500 mt-0.5 shrink-0" />
          <p className="text-sm text-red-600 leading-snug">{error}</p>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <Label htmlFor="name">Full name</Label>
          <Input
            id="name"
            type="text"
            autoComplete="name"
            placeholder="John Smith"
            className="mt-1.5"
            {...register('name')}
          />
          {errors.name && <p className="mt-1.5 text-xs text-red-500">{errors.name.message}</p>}
        </div>

        <div>
          <Label htmlFor="email">Work email</Label>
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
          <Label htmlFor="password">Password</Label>
          <div className="mt-1.5">
            <PasswordInput
              id="password"
              autoComplete="new-password"
              placeholder="Create a strong password"
              {...register('password')}
            />
          </div>
          <PasswordStrength password={password} />
          {errors.password && <p className="mt-1.5 text-xs text-red-500">{errors.password.message}</p>}
        </div>

        <Button type="submit" disabled={isSubmitting} className="w-full mt-2">
          {isSubmitting ? (
            'Creating account…'
          ) : (
            <>
              Get started <I.arrowRight size={14} />
            </>
          )}
        </Button>

        <p className="text-center text-[11px] text-slate-400 leading-relaxed">
          By creating an account, you agree to our{' '}
          <a href="#" className="underline hover:text-slate-600">
            Terms
          </a>{' '}
          and{' '}
          <a href="#" className="underline hover:text-slate-600">
            Privacy Policy
          </a>
          .
        </p>
      </form>

      <p className="text-center text-sm text-slate-500 mt-6 pt-5 border-t border-slate-100">
        Already have an account?{' '}
        <Link to="/login" className="text-slate-900 font-medium hover:underline">
          Sign in
        </Link>
      </p>
    </Card>
  );
}

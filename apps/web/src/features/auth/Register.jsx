import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { RegisterSchema } from '@elvera/shared';
import { Link } from 'react-router-dom';
import { useState } from 'react';
import { ArrowRight, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PasswordInput } from '@/components/ui/password-input';
import { api } from '@/lib/api';
import { SocialAuth } from './SocialAuth';

function PasswordStrength({ password = '' }) {
  const checks = [
    { label: '8+ characters', met: password.length >= 8 },
    { label: 'One uppercase', met: /[A-Z]/.test(password) },
    { label: 'One number', met: /\d/.test(password) },
  ];

  if (!password) return null;

  return (
    <div className="flex gap-3 mt-2">
      {checks.map(({ label, met }) => (
        <div key={label} className="flex items-center gap-1">
          <div className={`w-1 h-1 rounded-full ${met ? 'bg-green-500' : 'bg-slate-300'}`} />
          <span className={`text-[11px] ${met ? 'text-green-600' : 'text-slate-400'}`}>{label}</span>
        </div>
      ))}
    </div>
  );
}

export function Register() {
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const { register, handleSubmit, watch, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(RegisterSchema),
  });
  const password = watch('password', '');

  const onSubmit = async (data) => {
    setError('');
    try {
      await api('/auth/register', { method: 'POST', body: data });
      setSuccess(true);
    } catch (err) {
      if (err.status === 429) {
        setError('Too many requests. Please wait a minute and try again.');
      } else {
        setError(err.message);
      }
    }
  };

  if (success) {
    return (
      <Card className="shadow-xl border-0 shadow-black/5">
        <CardContent className="p-6 text-center">
          <div className="mx-auto w-12 h-12 bg-green-50 rounded-full flex items-center justify-center mb-4">
            <CheckCircle2 className="w-6 h-6 text-green-500" />
          </div>
          <h2 className="text-lg font-semibold text-slate-900 mb-2">Check your email</h2>
          <p className="text-sm text-slate-500 mb-6 leading-relaxed">
            We sent a verification link to your email address. Click the link to activate your account.
          </p>
          <Link to="/login">
            <Button variant="outline" className="w-full">Back to sign in</Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="shadow-xl border-0 shadow-black/5">
      <CardContent className="p-6">
        <div className="text-center mb-6">
          <h2 className="text-lg font-semibold text-slate-900">Create your account</h2>
          <p className="text-sm text-slate-500 mt-1">Start your 30-day free trial</p>
        </div>

        <SocialAuth />

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-100 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0" />
            <p className="text-sm text-red-600 leading-snug">{error}</p>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <Label htmlFor="name" className="text-slate-700">Full name</Label>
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
            <Label htmlFor="email" className="text-slate-700">Email address</Label>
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
            <Label htmlFor="password" className="text-slate-700">Password</Label>
            <PasswordInput
              id="password"
              autoComplete="new-password"
              placeholder="Create a password"
              className="mt-1.5"
              {...register('password')}
            />
            <PasswordStrength password={password} />
            {errors.password && <p className="mt-1.5 text-xs text-red-500">{errors.password.message}</p>}
          </div>

          <Button type="submit" disabled={isSubmitting} className="w-full mt-2">
            {isSubmitting ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> Creating account...</>
            ) : (
              <>Get started <ArrowRight className="w-4 h-4" /></>
            )}
          </Button>

          <p className="text-center text-[11px] text-slate-400 leading-relaxed">
            By creating an account, you agree to our{' '}
            <a href="#" className="underline hover:text-slate-600">Terms</a> and{' '}
            <a href="#" className="underline hover:text-slate-600">Privacy Policy</a>
          </p>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-100 text-center">
          <p className="text-sm text-slate-500">
            Already have an account?{' '}
            <Link to="/login" className="text-slate-900 font-medium hover:underline">Sign in</Link>
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

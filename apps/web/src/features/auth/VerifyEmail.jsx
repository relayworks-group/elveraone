import { useEffect, useState, useRef } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { I } from '@/components/ui/icon';
import { api } from '@/lib/api';
import { CheckInboxCard } from './CheckInbox';

const resendVerification = (email) => api('/auth/resend-verification', { method: 'POST', body: { email } });

export function VerifyEmail() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const emailFromUrl = searchParams.get('email') || '';

  const [status, setStatus] = useState(token ? 'verifying' : 'inbox');
  const [message, setMessage] = useState('');
  const calledRef = useRef(false);

  useEffect(() => {
    if (!token) return;
    if (calledRef.current) return;
    calledRef.current = true;

    api(`/auth/verify-email?token=${encodeURIComponent(token)}`)
      .then(() => {
        setStatus('success');
        setMessage('Your email has been verified.');
      })
      .catch((err) => {
        setStatus('error');
        setMessage(err.message || 'Verification failed.');
      });
  }, [token]);

  if (status === 'inbox') {
    return (
      <CheckInboxCard
        email={emailFromUrl}
        headline="Verify your email"
        subline={
          <>
            We sent a verification link
            {emailFromUrl ? (
              <>
                {' '}
                to <span className="font-medium text-slate-700">{emailFromUrl}</span>
              </>
            ) : null}
            . Click the link to activate your account.
          </>
        }
        onResend={resendVerification}
        resendLabel="resend the link"
      />
    );
  }

  if (status === 'verifying') {
    return (
      <Card className="p-6 shadow-xl border-0 shadow-black/5 text-center">
        <div className="mx-auto w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center mb-4 text-slate-500">
          <I.loader size={22} className="animate-spin" />
        </div>
        <h2 className="text-lg font-semibold text-slate-900 mb-2">Verifying your email</h2>
        <p className="text-sm text-slate-500">This will only take a moment…</p>
      </Card>
    );
  }

  if (status === 'success') {
    return (
      <Card className="p-6 shadow-xl border-0 shadow-black/5 text-center">
        <div className="mx-auto w-14 h-14 bg-emerald-50 rounded-2xl flex items-center justify-center mb-4 text-emerald-500">
          <I.checkCircle size={22} />
        </div>
        <h2 className="text-lg font-semibold text-slate-900 mb-2">Email verified</h2>
        <p className="text-sm text-slate-500 mb-6">{message} You're all set.</p>
        <Link to="/login">
          <Button className="w-full">
            Continue to sign in <I.arrowRight size={14} />
          </Button>
        </Link>
      </Card>
    );
  }

  // Error — fall back to the inbox UX so the user can recover
  return (
    <CheckInboxCard
      email={emailFromUrl}
      headline="Link didn't work"
      subline={
        <>
          {message} The link may have expired or already been used
          {emailFromUrl ? (
            <>
              {' '}
              — we can send a fresh one to <span className="font-medium text-slate-700">{emailFromUrl}</span>.
            </>
          ) : (
            '.'
          )}
        </>
      }
      onResend={emailFromUrl ? resendVerification : undefined}
      resendLabel="send a new link"
    />
  );
}

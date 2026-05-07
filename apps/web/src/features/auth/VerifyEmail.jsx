import { useEffect, useState, useRef } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { CheckCircle2, AlertCircle, Loader2, ArrowRight } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';

export function VerifyEmail() {
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState('verifying');
  const [message, setMessage] = useState('');
  const calledRef = useRef(false);

  useEffect(() => {
    if (calledRef.current) return;
    calledRef.current = true;

    const token = searchParams.get('token');
    if (!token) {
      setStatus('error');
      setMessage('No verification token provided.');
      return;
    }

    api(`/auth/verify-email?token=${encodeURIComponent(token)}`)
      .then(() => {
        setStatus('success');
        setMessage('Your email has been verified.');
      })
      .catch((err) => {
        setStatus('error');
        setMessage(err.message || 'Verification failed.');
      });
  }, [searchParams]);

  return (
    <Card className="shadow-xl border-0 shadow-black/5">
      <CardContent className="p-6 text-center">
        {status === 'verifying' && (
          <>
            <div className="mx-auto w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mb-4">
              <Loader2 className="w-6 h-6 text-slate-500 animate-spin" />
            </div>
            <h2 className="text-lg font-semibold text-slate-900 mb-2">Verifying your email</h2>
            <p className="text-sm text-slate-500">This will only take a moment...</p>
          </>
        )}

        {status === 'success' && (
          <>
            <div className="mx-auto w-12 h-12 bg-green-50 rounded-full flex items-center justify-center mb-4">
              <CheckCircle2 className="w-6 h-6 text-green-500" />
            </div>
            <h2 className="text-lg font-semibold text-slate-900 mb-2">Email verified</h2>
            <p className="text-sm text-slate-500 mb-6">{message} You're all set.</p>
            <Link to="/login">
              <Button className="w-full">
                Continue to sign in <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
          </>
        )}

        {status === 'error' && (
          <>
            <div className="mx-auto w-12 h-12 bg-red-50 rounded-full flex items-center justify-center mb-4">
              <AlertCircle className="w-6 h-6 text-red-500" />
            </div>
            <h2 className="text-lg font-semibold text-slate-900 mb-2">Verification failed</h2>
            <p className="text-sm text-slate-500 mb-1">{message}</p>
            <p className="text-xs text-slate-400 mb-6">The link may have expired or already been used.</p>
            <Link to="/login">
              <Button variant="outline" className="w-full">Go to sign in</Button>
            </Link>
          </>
        )}
      </CardContent>
    </Card>
  );
}

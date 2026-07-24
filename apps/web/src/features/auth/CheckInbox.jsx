import { useEffect, useState, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { I } from '@/components/ui/icon';

const DEFAULT_COOLDOWN = 10;

export function ResendNotice({
  email,
  onResend,
  resendLabel = 'resend the link',
  cooldownSeconds = DEFAULT_COOLDOWN,
}) {
  const [status, setStatus] = useState('cooldown'); // '' | 'sending' | 'cooldown' | 'error'
  const [errorMsg, setErrorMsg] = useState('');
  const [cooldown, setCooldown] = useState(cooldownSeconds);
  const timerRef = useRef(null);

  const startCooldown = useCallback(() => {
    setCooldown(cooldownSeconds);
    setStatus('cooldown');
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setCooldown((prev) => {
        if (prev <= 1) {
          clearInterval(timerRef.current);
          setStatus('');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, [cooldownSeconds]);

  useEffect(() => {
    startCooldown();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [startCooldown]);

  const handleResend = async () => {
    if (!email) return;
    setStatus('sending');
    setErrorMsg('');
    try {
      await onResend(email);
      startCooldown();
    } catch (err) {
      setStatus('error');
      setErrorMsg(err.message || 'Could not send. Please try again in a moment.');
    }
  };

  return (
    <div className="bg-amber-50 border border-amber-100 rounded-lg p-3 mt-5 text-left flex items-start gap-2.5">
      <I.info size={16} className="text-amber-600 mt-0.5 shrink-0" />
      <p className="text-xs text-amber-700 leading-relaxed">
        Didn't get it? Check spam,{' '}
        {status === 'cooldown' ? (
          <>
            or <span className="font-medium text-amber-800">resend in {cooldown}s</span>.
          </>
        ) : status === 'sending' ? (
          <>
            or <span className="font-medium">sending…</span>
          </>
        ) : status === 'error' ? (
          <>
            or{' '}
            <button
              type="button"
              onClick={handleResend}
              className="underline font-medium text-red-600 hover:text-red-700"
            >
              try resending again
            </button>
            . {errorMsg}
          </>
        ) : (
          <>
            or{' '}
            <button
              type="button"
              onClick={handleResend}
              disabled={!email}
              className="underline font-medium text-amber-800 hover:text-amber-900 disabled:opacity-60 disabled:no-underline"
            >
              {resendLabel}
            </button>
            .
          </>
        )}
      </p>
    </div>
  );
}

export function CheckInboxCard({
  email,
  headline,
  subline,
  onResend,
  resendLabel,
  backTo = '/login',
  backLabel = 'Back to sign in',
}) {
  return (
    <Card className="p-6 shadow-xl border-0 shadow-black/5 text-center">
      <div className="mx-auto w-14 h-14 bg-blue-50 rounded-2xl flex items-center justify-center mb-4 text-blue-500">
        <I.mail size={22} />
      </div>
      <h2 className="text-lg font-semibold text-slate-900 mb-2">{headline}</h2>
      <p className="text-sm text-slate-500 leading-relaxed">{subline}</p>

      {onResend && <ResendNotice email={email} onResend={onResend} resendLabel={resendLabel} />}

      <Link to={backTo}>
        <Button variant="outline" className="w-full mt-5">
          <I.arrowLeft size={14} /> {backLabel}
        </Button>
      </Link>
    </Card>
  );
}

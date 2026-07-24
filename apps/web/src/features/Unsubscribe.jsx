import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '@/lib/api';
import { I } from '@/components/ui/icon';

/**
 * Public, no-auth unsubscribe confirmation page. Reads the signed token from
 * the URL and calls the public endpoint, which flips the customer's opt-out
 * flag. The token — not any session — authorises the change.
 */
export function Unsubscribe() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const [state, setState] = useState('loading'); // loading | done | error
  const [channel, setChannel] = useState('email');

  useEffect(() => {
    let cancelled = false;
    if (!token) {
      setState('error');
      return;
    }
    api(`/public/unsubscribe?token=${encodeURIComponent(token)}`)
      .then((res) => {
        if (cancelled) return;
        setChannel(res?.data?.channel || 'email');
        setState('done');
      })
      .catch(() => {
        if (!cancelled) setState('error');
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-sm">
        {state === 'loading' && (
          <>
            <I.loader size={28} className="animate-spin text-slate-400 mx-auto mb-3" />
            <p className="text-sm text-slate-500">Processing your request…</p>
          </>
        )}
        {state === 'done' && (
          <>
            <div className="w-12 h-12 rounded-full bg-emerald-50 flex items-center justify-center mx-auto mb-4">
              <I.checkCircle size={24} className="text-emerald-600" />
            </div>
            <h1 className="text-lg font-bold text-slate-900">You&rsquo;ve been unsubscribed</h1>
            <p className="text-sm text-slate-500 mt-2">
              You will no longer receive marketing {channel === 'sms' ? 'text messages' : 'emails'} from this
              store. Transactional messages about your orders may still be sent.
            </p>
          </>
        )}
        {state === 'error' && (
          <>
            <div className="w-12 h-12 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-4">
              <I.alertTri size={24} className="text-red-600" />
            </div>
            <h1 className="text-lg font-bold text-slate-900">Link expired or invalid</h1>
            <p className="text-sm text-slate-500 mt-2">
              This unsubscribe link is invalid. If you keep receiving unwanted messages, reply to one of them
              and ask to be removed.
            </p>
          </>
        )}
      </div>
    </div>
  );
}

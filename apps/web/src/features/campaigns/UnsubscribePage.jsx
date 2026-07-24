import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '@/lib/api';
import { Logo } from '@/components/ui/logo';
import { I } from '@/components/ui/icon';

/**
 * Public marketing-unsubscribe confirmation (no auth). Reached from the footer
 * link in a campaign email/SMS: `/unsubscribe?token=...`. Calls the public API,
 * which verifies the signed token and clears the customer's consent.
 */
export function UnsubscribePage() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [state, setState] = useState({ status: 'loading' });

  useEffect(() => {
    let active = true;
    if (!token) {
      setState({ status: 'error', message: 'This unsubscribe link is missing its token.' });
      return undefined;
    }
    api(`/public/unsubscribe?token=${encodeURIComponent(token)}`)
      .then((res) => active && setState({ status: 'done', data: res.data }))
      .catch(
        (err) =>
          active &&
          setState({ status: 'error', message: err.message || 'This link is invalid or has expired.' }),
      );
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md">
        <div className="flex justify-center mb-6">
          <Logo size={32} />
        </div>
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 text-center">
          {state.status === 'loading' && (
            <>
              <I.loader size={28} className="mx-auto text-slate-300 animate-spin" />
              <p className="mt-4 text-sm text-slate-500">Updating your preferences…</p>
            </>
          )}

          {state.status === 'done' && (
            <>
              <div className="w-14 h-14 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                <I.checkCircle size={28} />
              </div>
              <h1 className="mt-4 text-xl font-bold text-slate-900">
                {state.data?.already ? 'Already unsubscribed' : 'You’re unsubscribed'}
              </h1>
              <p className="mt-2 text-sm text-slate-500 leading-relaxed">
                {state.data?.email ? (
                  <>
                    <span className="font-medium text-slate-700">{state.data.email}</span> will no longer
                    receive marketing emails or SMS from this business.
                  </>
                ) : (
                  'You will no longer receive marketing messages from this business.'
                )}
              </p>
              <p className="mt-4 text-[12px] text-slate-400">
                Changed your mind? Contact the business to opt back in.
              </p>
            </>
          )}

          {state.status === 'error' && (
            <>
              <div className="w-14 h-14 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
                <I.alertCircle size={28} />
              </div>
              <h1 className="mt-4 text-xl font-bold text-slate-900">Link problem</h1>
              <p className="mt-2 text-sm text-slate-500 leading-relaxed">{state.message}</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

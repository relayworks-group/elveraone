import { useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';

const API_URL = import.meta.env.VITE_API_URL || '/v1';

function money(n, currency = 'AUD') {
  return new Intl.NumberFormat('en-AU', { style: 'currency', currency }).format(Number(n) || 0);
}

async function getInvoice(token, signal) {
  const res = await fetch(`${API_URL}/public/invoices/${token}`, { signal });
  if (res.status === 404) throw new Error('not_found');
  if (!res.ok) throw new Error('load_failed');
  return (await res.json()).data;
}

// Public, no-auth page reached from the "Pay now" link in an invoice email.
export function InvoicePayPage() {
  const { token } = useParams();
  const [params] = useSearchParams();
  const justPaid = params.get('paid') === '1';
  const [inv, setInv] = useState(null);
  const [state, setState] = useState('loading'); // loading | ready | notfound | error
  const [paying, setPaying] = useState(false);
  const [err, setErr] = useState(null);
  const pollRef = useRef(0);

  useEffect(() => {
    const ctrl = new AbortController();
    getInvoice(token, ctrl.signal)
      .then((d) => {
        setInv(d);
        setState('ready');
      })
      .catch((e) => {
        if (e.name === 'AbortError') return;
        setState(e.message === 'not_found' ? 'notfound' : 'error');
      });
    return () => ctrl.abort();
  }, [token]);

  // After returning from Stripe (?paid=1) the webhook may lag — re-fetch a few
  // times until the balance reflects the payment.
  useEffect(() => {
    if (!justPaid || !inv || inv.payable === false) return undefined;
    if (pollRef.current >= 6) return undefined;
    const t = setTimeout(async () => {
      pollRef.current += 1;
      try {
        setInv(await getInvoice(token));
      } catch {
        /* keep last view */
      }
    }, 2000);
    return () => clearTimeout(t);
  }, [justPaid, inv, token]);

  const pay = async () => {
    setPaying(true);
    setErr(null);
    try {
      const key = (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`).replace(
        /[^A-Za-z0-9_-]/g,
        '',
      );
      const res = await fetch(`${API_URL}/public/invoices/${token}/pay`, {
        method: 'POST',
        headers: { 'Idempotency-Key': key },
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body?.error?.message || 'Could not start payment');
      if (body?.data?.url) {
        window.location.assign(body.data.url);
        return;
      }
      throw new Error('Could not start payment');
    } catch (e) {
      setErr(e.message);
      setPaying(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-sm p-7">
        {state === 'loading' && <p className="text-center text-sm text-slate-400">Loading invoice…</p>}
        {state === 'notfound' && (
          <p className="text-center text-sm text-slate-600">This invoice link is invalid or has expired.</p>
        )}
        {state === 'error' && (
          <p className="text-center text-sm text-rose-600">Something went wrong loading this invoice.</p>
        )}
        {state === 'ready' && inv && (
          <>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">{inv.business_name}</p>
            <h1 className="text-lg font-bold text-slate-900 mt-1">Invoice {inv.invoice_number}</h1>

            {inv.payable ? (
              <>
                <div className="mt-6 rounded-xl bg-slate-50 border border-slate-100 p-4">
                  <p className="text-xs text-slate-500">Amount due</p>
                  <p className="text-3xl font-bold text-slate-900 tracking-tight mt-0.5">
                    {money(inv.balance, inv.currency)}
                  </p>
                  {inv.due_date && <p className="text-xs text-slate-500 mt-1">Due {inv.due_date}</p>}
                </div>
                {err && <p className="mt-3 text-xs text-rose-600">{err}</p>}
                <button
                  type="button"
                  onClick={pay}
                  disabled={paying}
                  className="mt-5 w-full h-11 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-60"
                >
                  {paying ? 'Redirecting…' : `Pay ${money(inv.balance, inv.currency)}`}
                </button>
                <p className="mt-3 text-center text-[11px] text-slate-400">Secure payment by Stripe.</p>
              </>
            ) : (
              <div className="mt-6 rounded-xl bg-emerald-50 border border-emerald-100 p-5 text-center">
                <p className="text-sm font-semibold text-emerald-800">
                  {inv.status === 'paid' ? 'This invoice is paid' : 'Nothing to pay'}
                </p>
                <p className="text-xs text-emerald-700 mt-1">{money(inv.total, inv.currency)} · thank you.</p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

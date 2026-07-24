import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Input } from '@/components/ui/input';
import { I } from '@/components/ui/icon';
import { useAuth } from '@/lib/auth';
import { useCustomers, flattenCustomers } from '@/lib/queries/customer';

// Look up an existing CRM customer and prefill the invoice's bill-to details,
// instead of retyping. Searches the server (name / email / company) as you type.
// Dropdown renders in a portal (fixed position) so no overflow ancestor clips it.
export function CustomerPicker({ onPick }) {
  const { currentWorkspace } = useAuth();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [rect, setRect] = useState(null);
  const btnRef = useRef(null);
  const popRef = useRef(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);

  const place = () => {
    const r = btnRef.current?.getBoundingClientRect();
    if (r) setRect({ right: window.innerWidth - r.right, top: r.bottom + 4, width: Math.max(r.width, 320) });
  };

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => {
      if (btnRef.current?.contains(e.target) || popRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    const onMove = () => setOpen(false);
    document.addEventListener('mousedown', onDoc);
    window.addEventListener('scroll', onMove, true);
    window.addEventListener('resize', onMove);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      window.removeEventListener('scroll', onMove, true);
      window.removeEventListener('resize', onMove);
    };
  }, [open]);

  const customersQ = useCustomers(currentWorkspace?.id, {
    q: debounced || undefined,
    limit: 20,
  });
  const results = flattenCustomers(customersQ).slice(0, 20);

  const pick = (cust) => {
    onPick(cust);
    setOpen(false);
    setQ('');
  };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={() => {
          if (open) {
            setOpen(false);
          } else {
            place();
            setOpen(true);
          }
        }}
        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:bg-slate-50"
      >
        <I.search size={13} /> Find existing customer
      </button>
      {open &&
        rect &&
        createPortal(
          <div
            ref={popRef}
            style={{ position: 'fixed', right: rect.right, top: rect.top, width: rect.width, zIndex: 60 }}
            className="max-h-80 overflow-auto rounded-lg border border-slate-200 bg-white shadow-lg"
          >
            <div className="sticky top-0 z-10 border-b border-slate-100 bg-white p-1.5">
              <div className="relative">
                <I.search size={13} className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400" />
                <Input
                  autoFocus
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search name or email…"
                  className="h-7 pl-7 text-xs"
                />
              </div>
            </div>
            <ul className="py-1">
              {customersQ.isLoading ? (
                <li className="px-3 py-2 text-xs text-slate-400">Searching…</li>
              ) : results.length === 0 ? (
                <li className="px-3 py-2 text-xs text-slate-400">
                  {debounced ? 'No matching customers' : 'Type to search your customers'}
                </li>
              ) : (
                results.map((cust) => (
                  <li key={cust.id}>
                    <button
                      type="button"
                      onClick={() => pick(cust)}
                      className="w-full px-3 py-1.5 text-left hover:bg-slate-50"
                    >
                      <p className="text-xs font-medium text-slate-800 truncate">{cust.name}</p>
                      {cust.email && <p className="text-[11px] text-slate-500 truncate">{cust.email}</p>}
                    </button>
                  </li>
                ))
              )}
            </ul>
          </div>,
          document.body,
        )}
    </>
  );
}

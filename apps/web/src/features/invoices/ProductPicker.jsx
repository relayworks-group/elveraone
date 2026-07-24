import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Input } from '@/components/ui/input';
import { I } from '@/components/ui/icon';
import { cn } from '@/lib/cn';

// Searchable catalogue picker for an invoice line. Replaces a plain <select>
// that becomes unusable with many SKUs — type to filter by SKU or name.
//
// The dropdown renders in a portal with fixed positioning so it escapes the
// items table's `overflow-hidden` wrapper (which would otherwise clip it).
export function ProductPicker({ products, value, onPick, className }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [rect, setRect] = useState(null);
  const btnRef = useRef(null);
  const popRef = useRef(null);
  const selected = products.find((p) => p.id === value) || null;

  const place = () => {
    const r = btnRef.current?.getBoundingClientRect();
    if (r) setRect({ left: r.left, top: r.bottom + 4, width: Math.max(r.width, 256) });
  };

  const openMenu = () => {
    place();
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => {
      if (btnRef.current?.contains(e.target) || popRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    // Reposition isn't worth the complexity — close on scroll/resize so the
    // fixed-position menu never detaches from its trigger.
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

  const matches = useMemo(() => {
    const term = q.trim().toLowerCase();
    const list = term
      ? products.filter((p) => `${p.sku || ''} ${p.name}`.toLowerCase().includes(term))
      : products;
    return list.slice(0, 50);
  }, [products, q]);

  const pick = (id) => {
    onPick(id);
    setOpen(false);
    setQ('');
  };

  return (
    <div className={cn('w-36 shrink-0', className)}>
      <button
        ref={btnRef}
        type="button"
        onClick={() => (open ? setOpen(false) : openMenu())}
        title="Insert a catalogue product"
        className="flex h-8 w-full items-center justify-between gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs text-slate-500 hover:bg-slate-50"
      >
        <span className="truncate">{selected ? selected.sku || selected.name : 'Catalogue…'}</span>
        <I.chevDown size={13} className="shrink-0 text-slate-400" />
      </button>
      {open &&
        rect &&
        createPortal(
          <div
            ref={popRef}
            style={{ position: 'fixed', left: rect.left, top: rect.top, width: rect.width, zIndex: 60 }}
            className="max-h-72 overflow-auto rounded-lg border border-slate-200 bg-white shadow-lg"
          >
            <div className="sticky top-0 z-10 border-b border-slate-100 bg-white p-1.5">
              <div className="relative">
                <I.search size={13} className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400" />
                <Input
                  autoFocus
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search SKU or name…"
                  className="h-7 pl-7 text-xs"
                />
              </div>
            </div>
            <ul className="py-1">
              <li>
                <button
                  type="button"
                  onClick={() => pick('')}
                  className="w-full px-3 py-1.5 text-left text-xs text-slate-500 hover:bg-slate-50"
                >
                  Clear / custom item
                </button>
              </li>
              {matches.length === 0 ? (
                <li className="px-3 py-2 text-xs text-slate-400">No matches</li>
              ) : (
                matches.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => pick(p.id)}
                      className={cn(
                        'w-full px-3 py-1.5 text-left text-xs hover:bg-slate-50',
                        p.id === value && 'bg-slate-50',
                      )}
                    >
                      <span className="font-mono text-slate-500">{p.sku || '—'}</span>
                      <span className="text-slate-700"> · {p.name}</span>
                    </button>
                  </li>
                ))
              )}
            </ul>
          </div>,
          document.body,
        )}
    </div>
  );
}

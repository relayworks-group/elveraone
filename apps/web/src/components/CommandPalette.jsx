import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { I } from '@/components/ui/icon';
import { cn } from '@/lib/cn';

const NAV_ITEMS = [
  { group: 'Jump to', icon: I.dashboard, label: 'Dashboard', to: '/' },
  { group: 'Jump to', icon: I.sparkles, label: 'Get started', to: '/get-started' },
  { group: 'Jump to', icon: I.cart, label: 'Orders', to: '/orders' },
  { group: 'Jump to', icon: I.file, label: 'Invoices', to: '/invoices' },
  { group: 'Jump to', icon: I.users, label: 'Customers', to: '/customers' },
  { group: 'Jump to', icon: I.pkg, label: 'Products', to: '/products' },
  { group: 'Jump to', icon: I.boxes, label: 'Inventory', to: '/inventory' },
  { group: 'Jump to', icon: I.bank, label: 'Banking', to: '/banking' },
  { group: 'Jump to', icon: I.receipt, label: 'Expenses', to: '/expenses' },
  { group: 'Jump to', icon: I.trend, label: 'Reports', to: '/reports' },
  { group: 'Jump to', icon: I.banknote, label: 'Payroll', to: '/payroll/staff' },
  { group: 'Jump to', icon: I.store, label: 'Storefront', to: '/storefront' },
  { group: 'Jump to', icon: I.tag, label: 'Discount codes', to: '/discount-codes' },
  { group: 'Jump to', icon: I.settings, label: 'Settings', to: '/settings' },

  { group: 'Create', icon: I.plus, label: 'New invoice', to: '/invoices', shortcut: 'I' },
  { group: 'Create', icon: I.plus, label: 'New expense', to: '/expenses', shortcut: 'E' },
  { group: 'Create', icon: I.plus, label: 'New customer', to: '/customers', shortcut: 'C' },
  { group: 'Create', icon: I.plus, label: 'New product', to: '/products', shortcut: 'P' },
  { group: 'Create', icon: I.plus, label: 'Record sale', to: '/pos' },
  { group: 'Create', icon: I.plus, label: 'Create workspace', to: '/onboarding' },

  { group: 'Account', icon: I.users, label: 'My profile', to: '/settings?tab=profile' },
  { group: 'Account', icon: I.shieldCheck, label: 'Security', to: '/settings?tab=security' },
  { group: 'Account', icon: I.card, label: 'Billing', to: '/settings?tab=billing' },
];

export function CommandPalette({ open, onClose }) {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const listRef = useRef(null);

  // Reset on open
  useEffect(() => {
    if (open) {
      setQ('');
      setActive(0);
    }
  }, [open]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return NAV_ITEMS;
    return NAV_ITEMS.filter((i) => i.label.toLowerCase().includes(needle));
  }, [q]);

  const groups = useMemo(() => {
    const map = new Map();
    filtered.forEach((item) => {
      if (!map.has(item.group)) map.set(item.group, []);
      map.get(item.group).push(item);
    });
    return Array.from(map.entries());
  }, [filtered]);

  // Flat order for arrow-key nav
  const flatList = useMemo(() => groups.flatMap(([, items]) => items), [groups]);

  useEffect(() => {
    if (active >= flatList.length) setActive(0);
  }, [flatList.length, active]);

  const choose = (item) => {
    onClose?.();
    if (item?.to) navigate(item.to);
  };

  const onKey = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose?.();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => Math.min(flatList.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      choose(flatList[active]);
    }
  };

  // Scroll active item into view
  useEffect(() => {
    const el = listRef.current?.querySelector(`[data-cmd-index="${active}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  // Lock body scroll while open
  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  if (!open) return null;

  let flatIdx = -1;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[100] bg-slate-900/30 backdrop-blur-sm flex items-start justify-center pt-[15vh] p-4 anim-fade"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden anim-slide-up"
        onKeyDown={onKey}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-100">
          <I.search size={18} className="text-slate-400" />
          <input
            autoFocus
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setActive(0);
            }}
            placeholder="Search or jump to…"
            className="flex-1 text-base outline-none placeholder:text-slate-400 bg-transparent"
          />
          <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-500 font-mono">
            ESC
          </kbd>
        </div>

        <div ref={listRef} className="max-h-[55vh] overflow-y-auto py-1">
          {groups.map(([group, items]) => (
            <div key={group} className="py-1">
              <p className="px-4 py-1 text-[10px] uppercase tracking-wider font-semibold text-slate-400">
                {group}
              </p>
              {items.map((item) => {
                flatIdx += 1;
                const isActive = flatIdx === active;
                const Icon = item.icon;
                const i = flatIdx;
                return (
                  <button
                    key={`${group}-${item.label}`}
                    data-cmd-index={i}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => choose(item)}
                    className={cn(
                      'w-full flex items-center gap-3 px-4 py-2 text-sm text-left transition-colors',
                      isActive ? 'bg-slate-100' : 'hover:bg-slate-50',
                    )}
                  >
                    <Icon size={14} className="text-slate-500 shrink-0" />
                    <span className="flex-1 text-slate-700 truncate">{item.label}</span>
                    {item.shortcut && (
                      <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-500 font-mono">
                        ⌘{item.shortcut}
                      </kbd>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
          {flatList.length === 0 && (
            <div className="px-4 py-8 text-center text-sm text-slate-400">No results for "{q}"</div>
          )}
        </div>

        <div className="px-4 py-2 border-t border-slate-100 bg-slate-50/50 flex items-center gap-4 text-[10px] text-slate-500">
          <span className="inline-flex items-center gap-1">
            <kbd className="px-1 py-0.5 rounded bg-white border border-slate-200 font-mono">↵</kbd> Open
          </span>
          <span className="inline-flex items-center gap-1">
            <kbd className="px-1 py-0.5 rounded bg-white border border-slate-200 font-mono">↑↓</kbd> Navigate
          </span>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { I } from '@/components/ui/icon';
import { cn } from '@/lib/cn';

// TODO: replace with a real GET /notifications endpoint when the
// notifications module ships. Shape kept stable so the swap is
// just a useQuery wrap around the same item objects.
const SEED = [
  {
    id: 1,
    kind: 'invoice_paid',
    title: 'Invoice INV-2031 paid',
    body: 'Atlas Coffee paid $1,240.00 via card',
    time: '2m ago',
    unread: true,
    tone: 'green',
    icon: I.checkCircle,
  },
  {
    id: 2,
    kind: 'low_stock',
    title: 'Low stock: Espresso beans 1kg',
    body: 'Only 4 units left — reorder point is 12',
    time: '14m ago',
    unread: true,
    tone: 'amber',
    icon: I.alertTri,
  },
  {
    id: 3,
    kind: 'order',
    title: 'New online order #2287',
    body: '3 items · $84.50 · Sydney NSW',
    time: '32m ago',
    unread: true,
    tone: 'blue',
    icon: I.cart,
  },
  {
    id: 4,
    kind: 'reconcile',
    title: 'Bank reconciliation ready',
    body: '47 new transactions need matching',
    time: '1h ago',
    unread: false,
    tone: 'purple',
    icon: I.bank,
  },
  {
    id: 5,
    kind: 'payroll',
    title: 'Payrun draft created',
    body: 'Pay period 1–14 Nov · 12 employees · $34,920',
    time: '3h ago',
    unread: false,
    tone: 'amber',
    icon: I.banknote,
  },
  {
    id: 6,
    kind: 'invoice_due',
    title: 'Invoice INV-2014 overdue',
    body: 'Northstar Logistics · 6 days overdue · $4,200',
    time: '5h ago',
    unread: false,
    tone: 'red',
    icon: I.file,
  },
  {
    id: 7,
    kind: 'team',
    title: 'Maya joined the workspace',
    body: 'Accepted your invite as a Bookkeeper',
    time: 'Yesterday',
    unread: false,
    tone: 'slate',
    icon: I.users,
  },
];

const TONES = {
  green: 'bg-emerald-100 text-emerald-700',
  amber: 'bg-amber-100 text-amber-700',
  red: 'bg-red-100 text-red-700',
  blue: 'bg-blue-100 text-blue-700',
  purple: 'bg-purple-100 text-purple-700',
  slate: 'bg-slate-100 text-slate-700',
};

const FILTERS = ['all', 'unread', 'mentions'];

export function NotificationsDrawer({ open, onClose }) {
  const [items, setItems] = useState(SEED);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  const unreadCount = items.filter((n) => n.unread).length;
  const filtered = items.filter((n) => {
    if (filter === 'unread') return n.unread;
    if (filter === 'mentions') return n.kind === 'team';
    return true;
  });

  const markAllRead = () => setItems((all) => all.map((n) => ({ ...n, unread: false })));
  const dismiss = (id) => setItems((all) => all.filter((n) => n.id !== id));
  const toggleRead = (id) =>
    setItems((all) => all.map((n) => (n.id === id ? { ...n, unread: !n.unread } : n)));

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[90] anim-fade"
      role="dialog"
      aria-modal="true"
      aria-label="Notifications"
    >
      <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-sm" onClick={onClose} />

      <div className="absolute right-0 top-0 bottom-0 w-full max-w-md bg-white shadow-2xl flex flex-col anim-slide-right">
        <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600 shrink-0">
              <I.bell size={16} />
            </div>
            <div className="min-w-0">
              <p className="text-base font-semibold text-slate-900">Notifications</p>
              <p className="text-xs text-slate-500">
                {unreadCount > 0 ? `${unreadCount} unread` : "You're all caught up"}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 -mr-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 shrink-0"
          >
            <I.x size={16} />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-slate-100 flex items-center gap-1.5 shrink-0">
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={cn(
                'px-3 py-1 rounded-full text-xs font-medium capitalize transition-colors',
                filter === f ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
              )}
            >
              {f}
            </button>
          ))}
          <div className="ml-auto">
            <Button size="sm" variant="ghost" onClick={markAllRead} disabled={unreadCount === 0}>
              Mark all read
            </Button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center py-16 px-6">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center mb-3 text-slate-400">
                <I.bell size={20} />
              </div>
              <p className="text-sm font-medium text-slate-700">Nothing here</p>
              <p className="text-xs text-slate-400 mt-1">
                {filter === 'unread' ? "You're all caught up." : 'No notifications match this filter.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filtered.map((n) => {
                const Icon = n.icon;
                return (
                  <div
                    key={n.id}
                    className={cn(
                      'group flex gap-3 px-5 py-3.5 cursor-pointer hover:bg-slate-50/70',
                      n.unread && 'bg-blue-50/30',
                    )}
                    onClick={() => toggleRead(n.id)}
                  >
                    <div
                      className={cn(
                        'w-9 h-9 rounded-full flex items-center justify-center shrink-0',
                        TONES[n.tone],
                      )}
                    >
                      <Icon size={15} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start gap-2">
                        <p className="text-sm font-medium text-slate-900 leading-tight flex-1">{n.title}</p>
                        {n.unread && (
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-1.5 shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-slate-500 leading-snug mt-0.5">{n.body}</p>
                      <div className="flex items-center justify-between mt-1.5">
                        <p className="text-[10px] text-slate-400">{n.time}</p>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            dismiss(n.id);
                          }}
                          className="text-[11px] text-slate-400 hover:text-red-600 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          Dismiss
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50/50 flex items-center justify-between shrink-0">
          <p className="text-[11px] text-slate-400">
            Local preview · real feed ships with the notifications module
          </p>
          <Badge tone="amber" size="xs">
            Preview
          </Badge>
        </div>
      </div>
    </div>
  );
}

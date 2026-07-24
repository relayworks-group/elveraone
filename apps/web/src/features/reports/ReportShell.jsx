import { useEffect, useMemo, useRef, useState } from 'react';
import { Card } from '@/components/ui/card';
import { I } from '@/components/ui/icon';
import { cn } from '@/lib/cn';

// ── Date range presets ───────────────────────────────────────────
// Matches the prototype's range library + adds the AU FY presets the
// rest of the app uses (cross-checked against ReportControls).

function pad(n) {
  return String(n).padStart(2, '0');
}
function iso(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function lastDayOfMonth(year, monthIdx) {
  return new Date(year, monthIdx + 1, 0);
}

export const RANGES = [
  { id: '7d', label: 'Last 7 days' },
  { id: '30d', label: 'Last 30 days' },
  { id: '90d', label: 'Last 90 days' },
  { id: 'this_month', label: 'This month' },
  { id: 'last_month', label: 'Last month' },
  { id: 'this_quarter', label: 'This quarter' },
  { id: 'last_quarter', label: 'Last quarter' },
  { id: 'this_fy', label: 'This FY' },
  { id: 'last_fy', label: 'Last FY' },
  { id: 'ytd', label: 'Year to date' },
];

export function rangeWindow(id, today = new Date()) {
  const y = today.getFullYear();
  const m = today.getMonth();
  switch (id) {
    case '7d':
      return {
        from: iso(new Date(today.getTime() - 6 * 86_400_000)),
        to: iso(today),
      };
    case '30d':
      return {
        from: iso(new Date(today.getTime() - 29 * 86_400_000)),
        to: iso(today),
      };
    case '90d':
      return {
        from: iso(new Date(today.getTime() - 89 * 86_400_000)),
        to: iso(today),
      };
    case 'this_month':
      return { from: iso(new Date(y, m, 1)), to: iso(lastDayOfMonth(y, m)) };
    case 'last_month':
      return {
        from: iso(new Date(y, m - 1, 1)),
        to: iso(lastDayOfMonth(y, m - 1)),
      };
    case 'this_quarter': {
      const qStart = Math.floor(m / 3) * 3;
      return {
        from: iso(new Date(y, qStart, 1)),
        to: iso(lastDayOfMonth(y, qStart + 2)),
      };
    }
    case 'last_quarter': {
      const qStart = Math.floor(m / 3) * 3 - 3;
      const qy = qStart < 0 ? y - 1 : y;
      const qs = (qStart + 12) % 12;
      return {
        from: iso(new Date(qy, qs, 1)),
        to: iso(lastDayOfMonth(qy, qs + 2)),
      };
    }
    case 'this_fy': {
      const fyStart = m >= 6 ? y : y - 1;
      return { from: `${fyStart}-07-01`, to: `${fyStart + 1}-06-30` };
    }
    case 'last_fy': {
      const fyStart = (m >= 6 ? y : y - 1) - 1;
      return { from: `${fyStart}-07-01`, to: `${fyStart + 1}-06-30` };
    }
    case 'ytd':
      return { from: `${y}-01-01`, to: iso(today) };
    default:
      return { from: undefined, to: undefined };
  }
}

export function rangeLabel(id) {
  return RANGES.find((r) => r.id === id)?.label || 'Custom';
}

// ── Date range dropdown — matches prototype's pill-button menu ──
export function RangeDropdown({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const h = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open]);
  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-2 h-10 px-3.5 rounded-lg border border-slate-200 bg-white text-sm text-slate-700 hover:border-slate-300 transition-colors"
      >
        <I.calendar size={14} className="text-slate-400" />
        {rangeLabel(value)}
        <I.chevDown size={13} className="text-slate-400" />
      </button>
      {open ? (
        <div className="absolute right-0 top-12 z-30 w-48 bg-white rounded-xl shadow-lg border border-slate-200 py-1 anim-fade">
          {RANGES.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => {
                onChange?.(r.id);
                setOpen(false);
              }}
              className={cn(
                'w-full flex items-center justify-between px-3 py-2 text-sm text-left transition-colors',
                value === r.id
                  ? 'text-slate-900 font-medium bg-slate-50'
                  : 'text-slate-600 hover:bg-slate-50',
              )}
            >
              {r.label}
              {value === r.id ? <I.check size={14} className="text-slate-900" /> : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

// ── Basis toggle (accrual / cash) — segmented pill ──
export function BasisToggle({ value, onChange }) {
  return (
    <div className="inline-flex h-10 rounded-lg border border-slate-200 bg-slate-50 p-0.5">
      {['accrual', 'cash'].map((b) => (
        <button
          key={b}
          type="button"
          onClick={() => onChange?.(b)}
          className={cn(
            'h-full px-3 rounded-md text-xs font-semibold capitalize transition-colors',
            value === b ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700',
          )}
        >
          {b}
        </button>
      ))}
    </div>
  );
}

// ── Report content section — title + sub + action ──
export function ReportSection({ title, sub, action, children, className }) {
  // `min-w-0` is critical when ReportSection is used as a CSS grid /
  // flex item — by default grid items have `min-width: auto` which
  // refuses to shrink below an embedded chart's intrinsic SVG width,
  // pushing siblings off the viewport and producing a horizontal
  // scrollbar. Default it on; callers can still override via
  // className if they need the natural-width behaviour.
  return (
    <Card className={cn('p-5 min-w-0', className)}>
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="min-w-0">
          <p className="text-sm font-bold text-slate-900">{title}</p>
          {sub ? <p className="text-xs text-slate-500 mt-0.5">{sub}</p> : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      {children}
    </Card>
  );
}

// ── Breadcrumb / context bar for report detail pages ──
//
// Matches the prototype: "← All reports" on the left, range label
// + favourite star on the right.
export function ReportContextBar({ onBack, range, rangeNote, favorited, onToggleFave }) {
  return (
    <div className="flex items-center justify-between gap-3 flex-wrap">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900 transition-colors"
      >
        <I.chevLeft size={15} /> All reports
      </button>
      <div className="flex items-center gap-2">
        <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
          {rangeLabel(range)}
          {rangeNote ? ` · ${rangeNote}` : ''}
        </span>
        {onToggleFave ? (
          <button
            onClick={onToggleFave}
            title="Pin to favourites"
            className={cn(
              'w-8 h-8 rounded-lg flex items-center justify-center transition-colors',
              favorited
                ? 'text-amber-500 bg-amber-50'
                : 'text-slate-300 hover:text-slate-500 hover:bg-slate-50',
            )}
          >
            <I.star size={15} style={{ fill: favorited ? 'currentColor' : 'none' }} />
          </button>
        ) : null}
      </div>
    </div>
  );
}

// ── KPI card — title + value + optional delta + tone-coloured icon ─
//
// Matches the prototype: a small tone tile on the right with an icon,
// the value in tracking-tight bold, an optional `delta` percentage
// pill, and an optional `sub` line.
export function Kpi({ label, value, delta, sub, Icon, tone = 'slate' }) {
  const tones = {
    slate: 'bg-slate-100 text-slate-700',
    sky: 'bg-sky-50 text-sky-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    rose: 'bg-rose-50 text-rose-600',
    purple: 'bg-purple-50 text-purple-600',
  };
  const deltaTone = delta == null ? null : delta >= 0 ? 'text-emerald-600' : 'text-rose-600';
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between mb-1">
        <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-500">{label}</p>
        {Icon ? (
          <div className={cn('w-9 h-9 rounded-lg flex items-center justify-center', tones[tone])}>
            <Icon size={18} />
          </div>
        ) : null}
      </div>
      <p className="text-[26px] font-bold text-slate-900 leading-none tracking-tight tabular-nums">{value}</p>
      {sub || delta != null ? (
        <p className="text-[11px] text-slate-500 mt-1.5 flex items-center gap-1.5">
          {delta != null ? (
            <span className={cn('font-medium', deltaTone)}>
              {delta >= 0 ? '+' : ''}
              {Number(delta).toFixed(1)}%
            </span>
          ) : null}
          {sub ? <span>{sub}</span> : null}
        </p>
      ) : null}
    </Card>
  );
}

// Convenience: derive { range, from, to } from a single range id +
// allow custom override. Returns memoised filters for query keys.
export function useRangeFilters(range, override) {
  return useMemo(() => {
    if (override?.from || override?.to) return override;
    return rangeWindow(range);
  }, [range, override]);
}

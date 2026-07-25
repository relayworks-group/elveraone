import { useRef, useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { useUnpaidInvoiceCount } from '@/lib/queries/invoice';
import { useBusinessSettings } from '@/lib/queries/workspace';
import { Logo } from '@/components/ui/logo';
import { Avatar } from '@/components/ui/avatar';
import { I } from '@/components/ui/icon';

const NAV_SECTIONS = [
  {
    label: 'Overview',
    items: [
      { label: 'Dashboard', icon: I.dashboard, path: '/' },
      { label: 'Get started', icon: I.sparkles, path: '/get-started', badgeKey: 'getStarted' },
    ],
  },
  {
    label: 'Purchasing',
    items: [
      { label: 'Expenses', icon: I.receipt, path: '/expenses' },
      { label: 'Purchase orders', icon: I.truck, path: '/purchase-orders' },
      { label: 'Inventory', icon: I.boxes, path: '/inventory' },
    ],
  },
  {
    label: 'Ecommerce',
    items: [
      { label: 'Products', icon: I.pkg, path: '/products' },
      { label: 'Customers', icon: I.users, path: '/customers' },
      { label: 'Email & SMS', icon: I.mail, path: '/campaigns' },
      { label: 'Storefront', icon: I.store, path: '/storefront' },
      { label: 'Discount codes', icon: I.tag, path: '/discount-codes' },
    ],
  },
  {
    label: 'Sales',
    items: [
      { label: 'Orders', icon: I.cart, path: '/orders' },
      { label: 'Invoices', icon: I.file, path: '/invoices', badgeKey: 'invoicesUnpaid' },
      { label: 'Point of sale', icon: I.terminal, path: '/pos' },
    ],
  },
  {
    label: 'Accounting',
    items: [
      { label: 'Banking', icon: I.bank, path: '/banking', badgeKey: 'bankingUnreconciled' },
      { label: 'Chart of accounts', icon: I.layers, path: '/accounts' },
      { label: 'Reports', icon: I.trend, path: '/reports' },
    ],
  },
  {
    label: 'People',
    requireStaff: true,
    items: [{ label: 'Payroll', icon: I.banknote, path: '/payroll' }],
  },
];

function NavItem({ item, collapsed, badge, onSelect }) {
  const Icon = item.icon;
  const iconRef = useRef(null);
  const animate = () => iconRef.current?.startAnimation?.();
  const reset = () => iconRef.current?.stopAnimation?.();

  return (
    <NavLink
      to={item.path}
      end={item.path === '/'}
      onClick={onSelect}
      onMouseEnter={animate}
      onMouseLeave={reset}
      onFocus={animate}
      onBlur={reset}
      title={collapsed ? item.label : undefined}
      className={({ isActive }) =>
        cn(
          'w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-sm transition-colors text-left',
          isActive ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100',
          collapsed && 'justify-center',
        )
      }
    >
      {({ isActive }) => (
        <>
          <Icon ref={iconRef} size={15} className="shrink-0" />
          {!collapsed && (
            <>
              <span className="flex-1 truncate">{item.label}</span>
              {badge != null && (
                <span
                  className={cn(
                    'text-[10px] font-semibold px-1.5 py-0.5 rounded-full tabular-nums',
                    isActive ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-600',
                  )}
                >
                  {badge}
                </span>
              )}
            </>
          )}
        </>
      )}
    </NavLink>
  );
}

function WorkspaceSwitcher({ collapsed, onItemSelect }) {
  const { currentWorkspace, memberships, refresh } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [switching, setSwitching] = useState(null);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const planLabel =
    currentWorkspace?.plan === 'trial'
      ? 'Trial'
      : currentWorkspace?.plan
        ? currentWorkspace.plan.charAt(0).toUpperCase() + currentWorkspace.plan.slice(1)
        : '';

  const handleSwitch = async (workspaceId) => {
    if (workspaceId === currentWorkspace?.id) {
      setOpen(false);
      return;
    }
    setSwitching(workspaceId);
    try {
      await api(`/workspaces/${workspaceId}/switch`, { method: 'POST' });
      await refresh();
      toast.success('Workspace switched');
      setOpen(false);
    } catch (err) {
      toast.error(err.message || 'Failed to switch workspace');
    } finally {
      setSwitching(null);
    }
  };

  const handleCreate = () => {
    setOpen(false);
    onItemSelect?.();
    navigate('/onboarding');
  };

  if (collapsed) {
    return (
      <div className="relative" ref={containerRef}>
        <button
          onClick={() => setOpen((o) => !o)}
          className="rounded-md hover:bg-slate-100 p-0.5 transition-colors"
          title={`${currentWorkspace?.name || 'Workspace'}${planLabel ? ` · ${planLabel}` : ''}`}
        >
          <Logo size={28} />
        </button>
        {open && (
          <SwitcherDropdown
            memberships={memberships}
            currentId={currentWorkspace?.id}
            switching={switching}
            onSwitch={handleSwitch}
            onCreate={handleCreate}
            anchor="left-12 top-0"
          />
        )}
      </div>
    );
  }

  return (
    <div className="relative flex-1 min-w-0" ref={containerRef}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center gap-2 rounded-md hover:bg-slate-100 -mx-1 px-1 py-0.5 text-left"
      >
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-slate-900 leading-tight tracking-tight truncate">ElveraOne</p>
          <p className="text-[10px] text-slate-500 leading-tight truncate">
            {currentWorkspace?.name || 'Workspace'}
            {planLabel && ` · ${planLabel}`}
          </p>
        </div>
        <I.chevDown size={14} className="text-slate-400 shrink-0" />
      </button>
      {open && (
        <SwitcherDropdown
          memberships={memberships}
          currentId={currentWorkspace?.id}
          switching={switching}
          onSwitch={handleSwitch}
          onCreate={handleCreate}
          anchor="left-0 right-0 top-full mt-2"
        />
      )}
    </div>
  );
}

function SwitcherDropdown({ memberships, currentId, switching, onSwitch, onCreate, anchor }) {
  return (
    <div
      className={cn(
        'absolute z-50 bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden anim-fade',
        anchor,
      )}
      style={{ minWidth: 220 }}
    >
      <p className="px-3 pt-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
        Your workspaces
      </p>
      <div className="max-h-64 overflow-y-auto pb-1">
        {memberships.map((m) => {
          const ws = m.workspace || {};
          const name = ws.name || m.workspace_name || m.workspace_id;
          const isActive = m.workspace_id === currentId;
          const isSwitching = switching === m.workspace_id;
          return (
            <button
              key={m.workspace_id}
              onClick={() => onSwitch(m.workspace_id)}
              disabled={isSwitching}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-sm hover:bg-slate-50 text-left disabled:opacity-60"
            >
              <Avatar name={name} src={ws.logo_url} size={24} className="rounded-md" />
              <span className="flex-1 min-w-0 truncate text-slate-700">{name}</span>
              {isSwitching && <I.loader size={14} className="text-slate-400 animate-spin shrink-0" />}
              {!isSwitching && isActive && <I.check size={14} className="text-emerald-500 shrink-0" />}
            </button>
          );
        })}
        {memberships.length === 0 && <p className="px-3 py-2 text-xs text-slate-400">No workspaces yet.</p>}
      </div>
      <button
        onClick={onCreate}
        className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm text-slate-700 hover:bg-slate-50 border-t border-slate-100"
      >
        <I.plus size={14} className="text-slate-500" />
        <span>Create new workspace</span>
      </button>
    </div>
  );
}

export function Sidebar({ collapsed = false, onClose, onItemSelect }) {
  const { currentWorkspace } = useAuth();

  // Real business settings drive the nav gates: `has_staff` shows/hides the
  // Payroll section (the API enforces the same gate with a 403) and
  // `is_gst_registered` gates GST-only items. Default to visible while the
  // query loads so legit users never see nav items flicker away.
  const settingsQ = useBusinessSettings(currentWorkspace?.id);
  const businessSettings = {
    is_gst_registered: settingsQ.data?.is_gst_registered ?? true,
    has_staff: settingsQ.data?.has_staff ?? true,
  };

  // Real unpaid-invoice count from the API (sent + partial + overdue).
  // Polls every 60s so a freshly-paid invoice updates the badge.
  // getStarted + bankingUnreconciled stay placeholder until their
  // backends ship.
  const unpaidInvoicesQ = useUnpaidInvoiceCount(currentWorkspace?.id);
  const invoicesUnpaid = unpaidInvoicesQ.data ?? null;
  const badges = {
    getStarted: 3,
    // Hide the badge when zero so we don't show "0" next to Invoices.
    invoicesUnpaid: invoicesUnpaid && invoicesUnpaid > 0 ? invoicesUnpaid : null,
    bankingUnreconciled: 47,
  };

  return (
    <div className="h-full flex flex-col">
      <div
        className={cn(
          'h-14 flex items-center gap-2.5 border-b border-slate-100 shrink-0',
          collapsed ? 'px-3 justify-center' : 'px-4',
        )}
      >
        {!collapsed && <Logo size={26} />}
        <WorkspaceSwitcher collapsed={collapsed} onItemSelect={onItemSelect} />
        {!collapsed && (
          <button
            onClick={onClose}
            className="p-1 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-700 lg:hidden"
            aria-label="Close sidebar"
          >
            <I.x size={14} />
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto p-2.5 space-y-4">
        {NAV_SECTIONS.map((section, i) => {
          if (section.requireStaff && !businessSettings.has_staff) return null;
          const items = section.items.filter((item) => {
            if (item.requireGst && !businessSettings.is_gst_registered) return false;
            return true;
          });
          if (items.length === 0) return null;
          return (
            <div key={i}>
              {!collapsed && section.label && (
                <p className="px-2.5 mb-1.5 text-[10px] uppercase tracking-wider font-semibold text-slate-400">
                  {section.label}
                </p>
              )}
              <div className="space-y-0.5">
                {items.map((item) => (
                  <NavItem
                    key={item.path}
                    item={item}
                    collapsed={collapsed}
                    badge={item.badgeKey ? badges[item.badgeKey] : undefined}
                    onSelect={onItemSelect}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-slate-100 p-2.5 space-y-2">
        <NavItem
          item={{ label: 'Settings', icon: I.settings, path: '/settings' }}
          collapsed={collapsed}
          onSelect={onItemSelect}
        />
        {!collapsed && currentWorkspace?.plan === 'trial' && (
          <div className="p-3 rounded-lg bg-gradient-to-br from-purple-50 to-blue-50 border border-purple-100">
            <p className="text-[11px] font-semibold text-slate-900">Upgrade your plan</p>
            <p className="text-[10px] text-slate-500 mt-0.5 leading-tight">Keep your data and unlock more.</p>
            <button className="w-full mt-2 px-2 py-1.5 rounded-md bg-slate-900 text-white text-[11px] font-semibold">
              Upgrade plan
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

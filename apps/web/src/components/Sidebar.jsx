import { useRef } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';
import { Logo } from '@/components/ui/logo';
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
      { label: 'Bank reconciliation', icon: I.bank, path: '/banking', badgeKey: 'bankingUnreconciled' },
      { label: 'Chart of accounts', icon: I.layers, path: '/accounts' },
      { label: 'Trial balance', icon: I.sheet, path: '/reports/trial-balance' },
      { label: 'Profit & loss', icon: I.pie, path: '/reports/profit-and-loss' },
      { label: 'Balance sheet', icon: I.bar, path: '/reports/balance-sheet' },
      { label: 'Cash flow', icon: I.wallet, path: '/reports/cash-flow' },
      { label: 'BAS', icon: I.sheet, path: '/reports/bas', requireGst: true },
    ],
  },
  {
    label: 'Payroll',
    requireStaff: true,
    items: [
      { label: 'Staff members', icon: I.users, path: '/payroll/staff' },
      { label: 'Payrun', icon: I.banknote, path: '/payroll/payruns' },
      { label: 'Superannuation', icon: I.piggy, path: '/payroll/super' },
    ],
  },
  {
    label: 'Settings',
    items: [
      { label: 'Billing', icon: I.card, path: '/billing' },
      { label: 'Members', icon: I.users, path: '/settings/members' },
      { label: 'Business setup', icon: I.building, path: '/settings/business' },
      { label: 'Security', icon: I.shieldCheck, path: '/settings/security' },
    ],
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

export function Sidebar({ collapsed = false, onClose, onItemSelect }) {
  const { currentWorkspace } = useAuth();

  // TODO: fetch businessSettings to check is_gst_registered and has_staff
  const businessSettings = { is_gst_registered: true, has_staff: true };

  // TODO: replace with real counts from a /workspaces/nav-counts endpoint.
  // For now, mirror the design's static badges so the UI is wired end-to-end.
  const badges = {
    getStarted: 3,
    invoicesUnpaid: 4,
    bankingUnreconciled: 47,
  };

  const planLabel = currentWorkspace?.plan === 'trial'
    ? 'Trial'
    : currentWorkspace?.plan
      ? currentWorkspace.plan.charAt(0).toUpperCase() + currentWorkspace.plan.slice(1)
      : '';

  return (
    <div className="h-full flex flex-col">
      <div className={cn('h-14 flex items-center gap-2.5 border-b border-slate-100 shrink-0', collapsed ? 'px-3 justify-center' : 'px-4')}>
        <Logo size={26} />
        {!collapsed && (
          <>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-slate-900 leading-tight tracking-tight">ElveraOne</p>
              <p className="text-[10px] text-slate-500 leading-tight truncate">
                {currentWorkspace?.name || 'Workspace'}{planLabel && ` · ${planLabel}`}
              </p>
            </div>
            <button
              onClick={onClose}
              className="p-1 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-700 lg:hidden"
              aria-label="Close sidebar"
            >
              <I.x size={14} />
            </button>
          </>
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

      {!collapsed && currentWorkspace?.plan === 'trial' && (
        <div className="border-t border-slate-100 p-2.5">
          <div className="p-3 rounded-lg bg-gradient-to-br from-purple-50 to-blue-50 border border-purple-100">
            <p className="text-[11px] font-semibold text-slate-900">Upgrade your plan</p>
            <p className="text-[10px] text-slate-500 mt-0.5 leading-tight">Keep your data and unlock more.</p>
            <button className="w-full mt-2 px-2 py-1.5 rounded-md bg-slate-900 text-white text-[11px] font-semibold">
              Upgrade plan
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

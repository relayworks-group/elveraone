import { useState, useRef, useEffect } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Sidebar } from '@/components/Sidebar';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { I } from '@/components/ui/icon';

const PAGE_TITLES = {
  '/': 'Dashboard',
  '/get-started': 'Get started',
  '/expenses': 'Expenses',
  '/inventory': 'Inventory',
  '/products': 'Products',
  '/customers': 'Customers',
  '/campaigns': 'Email & SMS',
  '/storefront': 'Storefront',
  '/discount-codes': 'Discount codes',
  '/orders': 'Orders',
  '/invoices': 'Invoices',
  '/pos': 'Point of sale',
  '/banking': 'Bank reconciliation',
  '/accounts': 'Chart of accounts',
  '/reports/trial-balance': 'Trial balance',
  '/reports/profit-and-loss': 'Profit & loss',
  '/reports/balance-sheet': 'Balance sheet',
  '/reports/cash-flow': 'Cash flow',
  '/reports/bas': 'Business activity statement',
  '/payroll/staff': 'Staff members',
  '/payroll/payruns': 'Payrun',
  '/payroll/super': 'Superannuation',
  '/billing': 'Billing',
  '/settings/members': 'Members',
  '/settings/business': 'Business setup',
  '/settings/security': 'Security',
};

const PLAN_TONE = { trial: 'amber', enterprise: 'purple' };

export function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef(null);

  useEffect(() => {
    if (!userMenuOpen) return;
    const handleClick = (e) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [userMenuOpen]);

  const { user, currentWorkspace, memberships, logout, refresh } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const pageTitle = PAGE_TITLES[location.pathname] || '';
  const sidebarWidth = collapsed ? 64 : 240;

  return (
    <div className="min-h-screen bg-slate-100">
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-slate-950/40 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        style={{ width: sidebarWidth }}
        className={cn(
          'fixed top-0 left-0 bottom-0 z-50 bg-white border-r border-slate-200 flex flex-col transition-[width,transform] duration-200',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
          'lg:translate-x-0',
        )}
      >
        <Sidebar
          collapsed={collapsed}
          onClose={() => setMobileOpen(false)}
          onItemSelect={() => setMobileOpen(false)}
        />
      </aside>

      {/* TopBar */}
      <header
        style={{ '--sb-w': `${sidebarWidth}px` }}
        className="fixed top-0 right-0 left-0 lg:left-[var(--sb-w)] h-14 glass border-b border-slate-200 z-30 flex items-center gap-3 px-4 lg:px-5 transition-[left] duration-200"
      >
        <button
          onClick={() => setMobileOpen(true)}
          className="text-slate-400 hover:text-slate-700 lg:hidden"
          aria-label="Open sidebar"
        >
          <I.menu size={18} />
        </button>
        <button
          onClick={() => setCollapsed((c) => !c)}
          className="text-slate-400 hover:text-slate-700 hidden lg:inline-flex"
          aria-label="Toggle sidebar"
        >
          <I.menu size={16} />
        </button>

        <button
          type="button"
          className="hidden md:flex items-center gap-2 w-full max-w-md h-9 px-3 rounded-lg border border-slate-200 bg-slate-50/50 hover:bg-white hover:border-slate-300 transition-colors text-left"
          aria-label="Search"
        >
          <I.search size={14} className="text-slate-400" />
          <span className="text-xs text-slate-400 flex-1">Search anything · jump to...</span>
          <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-500 font-mono">⌘K</kbd>
        </button>

        <div className="flex-1 md:hidden">
          <h1 className="text-sm font-semibold text-slate-900 truncate">{pageTitle}</h1>
        </div>

        <div className="hidden md:block flex-1" />

        <Button size="sm" variant="outline" className="hidden md:inline-flex">
          <I.plus size={14} /> New
        </Button>

        <button
          type="button"
          className="relative w-9 h-9 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-600"
          aria-label="Notifications"
        >
          <I.bell size={16} />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-500 ring-2 ring-white" />
        </button>

        <div className="relative" ref={userMenuRef}>
          <button
            onClick={() => setUserMenuOpen((o) => !o)}
            className="flex items-center gap-2 pl-1.5 pr-3 h-9 rounded-lg hover:bg-slate-100"
          >
            <Avatar name={user?.name} size={24} />
            <span className="hidden sm:inline text-xs font-medium text-slate-700">
              {user?.name?.split(' ')[0]}
            </span>
            <I.chevDown size={12} className="text-slate-400 hidden sm:inline" />
          </button>

          {userMenuOpen && (
            <div className="absolute right-0 top-full mt-1 w-64 bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden z-50 anim-fade">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-3">
                <Avatar name={user?.name} size={36} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold truncate">{user?.name}</p>
                    {currentWorkspace?.plan && (
                      <Badge tone={PLAN_TONE[currentWorkspace.plan] || 'blue'} size="xs">
                        {currentWorkspace.plan === 'trial'
                          ? 'Trial'
                          : currentWorkspace.plan.charAt(0).toUpperCase() + currentWorkspace.plan.slice(1)}
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 truncate">{user?.email}</p>
                </div>
              </div>

              {memberships.length > 1 && (
                <div className="border-t border-slate-100 py-1">
                  <p className="px-3 py-1 text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                    Workspaces
                  </p>
                  {memberships.map((m) => (
                    <button
                      key={m.workspace_id}
                      onClick={async () => {
                        if (m.workspace_id === currentWorkspace?.id) return;
                        try {
                          await api(`/workspaces/${m.workspace_id}/switch`, { method: 'POST' });
                          await refresh();
                          setUserMenuOpen(false);
                        } catch { /* error surfaced by API client */ }
                      }}
                      className="flex items-center gap-2.5 w-full px-3 py-1.5 text-sm hover:bg-slate-50 text-left"
                    >
                      <I.building size={14} className="text-slate-400" />
                      <span className="truncate flex-1 text-slate-700">{m.workspace_name || m.workspace_id}</span>
                      {m.workspace_id === currentWorkspace?.id && (
                        <I.check size={14} className="text-emerald-500" />
                      )}
                    </button>
                  ))}
                </div>
              )}

              <div className="py-1 border-t border-slate-100">
                <button
                  onClick={() => { setUserMenuOpen(false); navigate('/settings/business'); }}
                  className="flex items-center gap-2.5 w-full px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 text-left"
                >
                  <I.settings size={14} className="text-slate-500" /> Settings
                </button>
                <button
                  onClick={() => setUserMenuOpen(false)}
                  className="flex items-center gap-2.5 w-full px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 text-left"
                >
                  <I.help size={14} className="text-slate-500" /> Help
                </button>
              </div>

              <div className="border-t border-slate-100 py-1">
                <button
                  onClick={async () => { setUserMenuOpen(false); await logout(); navigate('/login'); }}
                  className="flex items-center gap-2.5 w-full px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 text-left"
                >
                  <I.logout size={14} className="text-slate-500" /> Sign out
                </button>
              </div>

              <div className="border-t border-slate-100 px-3 py-2 flex items-center gap-2">
                <a href="#" className="text-[11px] text-slate-400 hover:text-slate-600">Privacy</a>
                <span className="text-[11px] text-slate-300">·</span>
                <a href="#" className="text-[11px] text-slate-400 hover:text-slate-600">Terms</a>
              </div>
            </div>
          )}
        </div>
      </header>

      <main
        style={{ '--sb-w': `${sidebarWidth}px`, paddingTop: 56 }}
        className="lg:pl-[var(--sb-w)] min-h-screen transition-[padding] duration-200"
      >
        <Outlet />
      </main>
    </div>
  );
}

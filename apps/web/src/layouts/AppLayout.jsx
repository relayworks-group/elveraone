import { useState, useRef, useEffect } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Menu, Bell, LogOut, Settings, HelpCircle, Check, Building2 } from 'lucide-react';
import { Sidebar } from '@/components/Sidebar';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';

function getInitials(name) {
  if (!name) return '?';
  return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

const AVATAR_COLORS = [
  'bg-blue-600', 'bg-emerald-600', 'bg-violet-600', 'bg-rose-600',
  'bg-amber-600', 'bg-cyan-600', 'bg-indigo-600', 'bg-pink-600',
  'bg-teal-600', 'bg-orange-600', 'bg-fuchsia-600', 'bg-lime-600',
];

function getAvatarColor(name) {
  if (!name) return AVATAR_COLORS[0];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

const PAGE_TITLES = {
  '/': 'Dashboard',
  '/get-started': 'Get Started',
  '/expenses': 'Expenses',
  '/inventory': 'Inventory',
  '/products': 'Products',
  '/customers': 'Customers',
  '/campaigns': 'Email & SMS',
  '/storefront': 'Storefront',
  '/discount-codes': 'Discount Codes',
  '/orders': 'Orders',
  '/invoices': 'Invoices',
  '/pos': 'Point of Sale',
  '/banking': 'Bank Reconciliation',
  '/accounts': 'Chart of Accounts',
  '/reports/trial-balance': 'Trial Balance',
  '/reports/profit-and-loss': 'Profit & Loss',
  '/reports/balance-sheet': 'Balance Sheet',
  '/reports/cash-flow': 'Cash Flow',
  '/reports/bas': 'Business Activity Statement',
  '/payroll/staff': 'Staff Members',
  '/payroll/payruns': 'Payrun',
  '/payroll/super': 'Superannuation',
  '/billing': 'Billing',
  '/settings/members': 'Members',
  '/settings/business': 'Business Setup',
  '/settings/security': 'Security',
};

export function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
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

  return (
    <div className="h-screen flex w-full bg-gradient-to-br from-slate-50 to-blue-50/30 overflow-hidden">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/30 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white/80 backdrop-blur-sm border-r border-slate-200 transform transition-transform duration-200 lg:translate-x-0 lg:static lg:z-auto ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <Sidebar onClose={() => setSidebarOpen(false)} />
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Header */}
        <header className="shrink-0 z-30 bg-white/80 backdrop-blur-sm border-b border-slate-200">
          <div className="flex items-center justify-between px-4 lg:px-6 h-14">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setSidebarOpen(true)}
                className="p-1.5 rounded-lg hover:bg-slate-100 transition-colors lg:hidden"
              >
                <Menu className="w-5 h-5 text-slate-600" />
              </button>
              <h1 className="text-sm font-semibold text-slate-900">{pageTitle}</h1>
            </div>

            <div className="flex items-center gap-2">
              <button className="relative p-1.5 rounded-lg hover:bg-slate-100 transition-colors">
                <Bell className="w-4 h-4 text-slate-500" />
              </button>

              <div className="relative" ref={userMenuRef}>
                <button
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className="flex items-center gap-2.5 pl-2 py-1 rounded-lg hover:bg-slate-100 transition-colors"
                >
                  <div className={`w-8 h-8 rounded-full ${getAvatarColor(user?.name)} flex items-center justify-center`}>
                    <span className="text-xs font-semibold text-white">{getInitials(user?.name)}</span>
                  </div>
                  <div className="hidden sm:block text-left">
                    <p className="text-xs font-medium text-slate-900 leading-none">{user?.name}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5 leading-none">{currentWorkspace?.name}</p>
                  </div>
                </button>

                {userMenuOpen && (
                    <div className="absolute right-0 top-full mt-1 w-56 bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden z-50">
                      <div className="flex items-center gap-3 px-3 py-3">
                        <div className={`w-9 h-9 rounded-full ${getAvatarColor(user?.name)} flex items-center justify-center shrink-0`}>
                          <span className="text-xs font-semibold text-white">{getInitials(user?.name)}</span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-medium text-slate-900 truncate">{user?.name}</p>
                            {currentWorkspace?.plan && (
                              <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full shrink-0 ${
                                currentWorkspace.plan === 'trial' ? 'bg-amber-100 text-amber-700'
                                : currentWorkspace.plan === 'enterprise' ? 'bg-purple-100 text-purple-700'
                                : 'bg-blue-100 text-blue-700'
                              }`}>
                                {currentWorkspace.plan === 'trial' ? 'Trial' : currentWorkspace.plan.charAt(0).toUpperCase() + currentWorkspace.plan.slice(1)}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-400 truncate">{user?.email}</p>
                        </div>
                      </div>
                      {memberships.length > 1 && (
                        <div className="border-t border-slate-100 py-1">
                          <p className="px-3 py-1 text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Workspaces</p>
                          {memberships.map((m) => (
                            <button
                              key={m.workspace_id}
                              onClick={async () => {
                                if (m.workspace_id === currentWorkspace?.id) return;
                                try {
                                  await api(`/workspaces/${m.workspace_id}/switch`, { method: 'POST' });
                                  await refresh();
                                  setUserMenuOpen(false);
                                } catch {}
                              }}
                              className="flex items-center gap-2.5 w-full px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50 transition-colors"
                            >
                              <Building2 className="w-3.5 h-3.5 text-slate-400" />
                              <span className="truncate flex-1 text-left">{m.workspace_name || m.workspace_id}</span>
                              {m.workspace_id === currentWorkspace?.id && (
                                <Check className="w-3.5 h-3.5 text-emerald-500" />
                              )}
                            </button>
                          ))}
                        </div>
                      )}
                      <div className="border-t border-slate-100 py-1">
                        <button
                          onClick={() => { setUserMenuOpen(false); navigate('/settings/business'); }}
                          className="flex items-center gap-2.5 w-full px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 transition-colors"
                        >
                          <Settings className="w-3.5 h-3.5 text-slate-400" /> Settings
                        </button>
                        <button
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-2.5 w-full px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 transition-colors"
                        >
                          <HelpCircle className="w-3.5 h-3.5 text-slate-400" /> Help
                        </button>
                      </div>
                      <div className="border-t border-slate-100 py-1">
                        <button
                          onClick={async () => { setUserMenuOpen(false); await logout(); navigate('/login'); }}
                          className="flex items-center gap-2.5 w-full px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 transition-colors"
                        >
                          <LogOut className="w-3.5 h-3.5 text-slate-400" /> Sign out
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
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard, PlayCircle, Receipt, Boxes, Package, Users, Mail, Store,
  ShoppingCart, FileText, CreditCard, Building2, FileSpreadsheet, PieChart, BarChart3,
  Wallet, Banknote, PiggyBank, X, Tag,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';

const NAV_SECTIONS = [
  {
    items: [
      { label: 'Get Started', icon: PlayCircle, path: '/get-started' },
      { label: 'Dashboard', icon: LayoutDashboard, path: '/' },
    ],
    activeColor: 'bg-blue-100 text-blue-700',
    hoverColor: 'hover:bg-blue-50 hover:text-blue-700',
  },
  {
    label: 'Purchasing',
    items: [
      { label: 'Expenses', icon: Receipt, path: '/expenses' },
      { label: 'Inventory', icon: Boxes, path: '/inventory' },
    ],
    activeColor: 'bg-red-100 text-red-700',
    hoverColor: 'hover:bg-red-50 hover:text-red-700',
  },
  {
    label: 'Ecommerce',
    items: [
      { label: 'Products', icon: Package, path: '/products' },
      { label: 'Customers', icon: Users, path: '/customers' },
      { label: 'Email & SMS', icon: Mail, path: '/campaigns' },
      { label: 'Storefront', icon: Store, path: '/storefront' },
      { label: 'Discount Codes', icon: Tag, path: '/discount-codes' },
    ],
    activeColor: 'bg-emerald-100 text-emerald-700',
    hoverColor: 'hover:bg-emerald-50 hover:text-emerald-700',
  },
  {
    label: 'Sales',
    items: [
      { label: 'Orders', icon: ShoppingCart, path: '/orders' },
      { label: 'Invoices', icon: FileText, path: '/invoices' },
      { label: 'Point of Sale', icon: CreditCard, path: '/pos' },
    ],
    activeColor: 'bg-blue-100 text-blue-700',
    hoverColor: 'hover:bg-blue-50 hover:text-blue-700',
  },
  {
    label: 'Accounting',
    items: [
      { label: 'Bank Reconciliation', icon: Building2, path: '/banking' },
      { label: 'Chart of Accounts', icon: Building2, path: '/accounts' },
      { label: 'Trial Balance', icon: FileSpreadsheet, path: '/reports/trial-balance' },
      { label: 'Profit & Loss', icon: PieChart, path: '/reports/profit-and-loss' },
      { label: 'Balance Sheet', icon: BarChart3, path: '/reports/balance-sheet' },
      { label: 'Cash Flow', icon: Wallet, path: '/reports/cash-flow' },
      { label: 'BAS', icon: FileSpreadsheet, path: '/reports/bas', requireGst: true },
    ],
    activeColor: 'bg-purple-100 text-purple-700',
    hoverColor: 'hover:bg-purple-50 hover:text-purple-700',
  },
  {
    label: 'Payroll',
    requireStaff: true,
    items: [
      { label: 'Staff Members', icon: Users, path: '/payroll/staff' },
      { label: 'Payrun', icon: Banknote, path: '/payroll/payruns' },
      { label: 'Superannuation', icon: PiggyBank, path: '/payroll/super' },
    ],
    activeColor: 'bg-orange-100 text-orange-700',
    hoverColor: 'hover:bg-orange-50 hover:text-orange-700',
  },
  {
    label: 'Settings',
    items: [
      { label: 'Billing', icon: CreditCard, path: '/billing' },
      { label: 'Members', icon: Users, path: '/settings/members' },
      { label: 'Business Setup', icon: Building2, path: '/settings/business' },
    ],
    activeColor: 'bg-slate-100 text-slate-700',
    hoverColor: 'hover:bg-slate-50 hover:text-slate-700',
  },
];

function NavItem({ item, activeColor, hoverColor }) {
  const Icon = item.icon;

  return (
    <NavLink
      to={item.path}
      end={item.path === '/'}
      className={({ isActive }) =>
        cn(
          'flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-all duration-150 mb-0.5',
          isActive
            ? `${activeColor} font-medium shadow-sm`
            : `text-slate-600 ${hoverColor}`
        )
      }
    >
      <Icon className="w-4 h-4 flex-shrink-0" />
      {item.label}
    </NavLink>
  );
}

export function Sidebar({ onClose }) {
  const { currentWorkspace } = useAuth();

  // TODO: fetch businessSettings to check is_gst_registered and has_staff
  const businessSettings = { is_gst_registered: true, has_staff: true };

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="px-5 h-14 border-b border-slate-200 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5">
          <img src="/logo.jpg" alt="ElveraOne" className="w-8 h-8 rounded-lg object-cover" />
          <div>
            <p className="text-sm font-bold text-slate-900 leading-none">ElveraOne</p>
            <p className="text-[10px] text-slate-400 mt-0.5">eERP</p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-lg hover:bg-slate-100 transition-colors lg:hidden"
        >
          <X className="w-4 h-4 text-slate-400" />
        </button>
      </div>

      {/* Workspace name */}
      {currentWorkspace && (
        <div className="px-5 py-2.5 border-b border-slate-100 shrink-0">
          <p className="text-xs font-medium text-slate-500 truncate">{currentWorkspace.name}</p>
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
        {NAV_SECTIONS.map((section, i) => {
          if (section.requireStaff && !businessSettings.has_staff) return null;

          const items = section.items.filter((item) => {
            if (item.requireGst && !businessSettings.is_gst_registered) return false;
            return true;
          });

          if (items.length === 0) return null;

          return (
            <div key={i}>
              {section.label && (
                <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider px-3 mb-1">
                  {section.label}
                </p>
              )}
              {items.map((item) => (
                <NavItem
                  key={item.path}
                  item={item}
                  activeColor={section.activeColor}
                  hoverColor={section.hoverColor}
                />
              ))}
            </div>
          );
        })}
      </nav>
    </div>
  );
}

import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { queryClient } from '@/lib/query-client';
import { AuthProvider } from '@/lib/auth';
import { isApex, appOrigin } from '@/lib/host';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { PublicOnlyRoute } from '@/components/PublicOnlyRoute';
import { AuthLayout } from '@/layouts/AuthLayout';
import { AppLayout } from '@/layouts/AppLayout';
import { Login } from '@/features/auth/Login';
import { Register } from '@/features/auth/Register';
import { ForgotPassword } from '@/features/auth/ForgotPassword';
import { ResetPassword } from '@/features/auth/ResetPassword';
import { VerifyEmail } from '@/features/auth/VerifyEmail';
import { Onboarding } from '@/features/onboarding/Onboarding';
import { GetStarted } from '@/features/onboarding/GetStarted';
import { NotFound } from '@/features/NotFound';
import { I } from '@/components/ui/icon';

// Dashboard pulls in echarts (~1MB) — load on demand, not in the main bundle.
const Dashboard = lazy(() =>
  import('@/features/dashboard/Dashboard').then((m) => ({ default: m.Dashboard })),
);
const SettingsPage = lazy(() =>
  import('@/features/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);
const Landing = lazy(() => import('@/features/landing/Landing').then((m) => ({ default: m.Landing })));
const Products = lazy(() => import('@/features/products/Products').then((m) => ({ default: m.Products })));
const Discounts = lazy(() =>
  import('@/features/discounts/Discounts').then((m) => ({ default: m.Discounts })),
);
const Storefront = lazy(() =>
  import('@/features/storefront/Storefront').then((m) => ({ default: m.Storefront })),
);
const StorefrontEditor = lazy(() =>
  import('@/features/storefront/EditorPage').then((m) => ({ default: m.StorefrontEditorPage })),
);
const Inventory = lazy(() =>
  import('@/features/inventory/Inventory').then((m) => ({ default: m.Inventory })),
);
const Orders = lazy(() => import('@/features/orders/Orders').then((m) => ({ default: m.Orders })));
const PointOfSale = lazy(() =>
  import('@/features/pos/PointOfSale').then((m) => ({ default: m.PointOfSale })),
);
const Expenses = lazy(() => import('@/features/expenses/Expenses').then((m) => ({ default: m.Expenses })));
const PurchaseOrders = lazy(() =>
  import('@/features/purchase-orders/PurchaseOrders').then((m) => ({ default: m.PurchaseOrders })),
);
const Accounts = lazy(() => import('@/features/accounts/Accounts').then((m) => ({ default: m.Accounts })));
const Payroll = lazy(() => import('@/features/payroll/Payroll').then((m) => ({ default: m.Payroll })));
const Customers = lazy(() =>
  import('@/features/customers/Customers').then((m) => ({ default: m.Customers })),
);
const CustomerDetail = lazy(() =>
  import('@/features/customers/CustomerDetailPage').then((m) => ({
    default: m.CustomerDetailPage,
  })),
);
const Segments = lazy(() => import('@/features/customers/Segments').then((m) => ({ default: m.Segments })));
const Campaigns = lazy(() =>
  import('@/features/campaigns/Campaigns').then((m) => ({ default: m.Campaigns })),
);
const Reports = lazy(() => import('@/features/reports/Reports').then((m) => ({ default: m.Reports })));
const TrialBalancePage = lazy(() =>
  import('@/features/reports/TrialBalancePage').then((m) => ({
    default: m.TrialBalancePage,
  })),
);
const BalanceSheetPage = lazy(() =>
  import('@/features/reports/BalanceSheetPage').then((m) => ({
    default: m.BalanceSheetPage,
  })),
);
const ProfitAndLossPage = lazy(() =>
  import('@/features/reports/ProfitAndLossPage').then((m) => ({
    default: m.ProfitAndLossPage,
  })),
);
const CashFlowPage = lazy(() =>
  import('@/features/reports/CashFlowPage').then((m) => ({ default: m.CashFlowPage })),
);
const BasPage = lazy(() => import('@/features/reports/BasPage').then((m) => ({ default: m.BasPage })));
const Invoices = lazy(() => import('@/features/invoices/Invoices').then((m) => ({ default: m.Invoices })));
const InvoiceDetailPage = lazy(() =>
  import('@/features/invoices/InvoiceDetailPage').then((m) => ({ default: m.InvoiceDetailPage })),
);
const InvoiceEditorPage = lazy(() =>
  import('@/features/invoices/InvoiceEditorPage').then((m) => ({ default: m.InvoiceEditorPage })),
);
// Public, visitor-facing storefront site (no auth). Self-contained nested router.
const PublicStore = lazy(() =>
  import('@/features/public-store/PublicStoreRoutes').then((m) => ({ default: m.PublicStoreRoutes })),
);

// Public invoice "Pay now" page (no auth), reached from the invoice email link.
const InvoicePay = lazy(() =>
  import('@/features/invoices/InvoicePayPage').then((m) => ({ default: m.InvoicePayPage })),
);

// Public marketing unsubscribe page (no auth), from a campaign email/SMS link.
const UnsubscribePage = lazy(() =>
  import('@/features/campaigns/UnsubscribePage').then((m) => ({ default: m.UnsubscribePage })),
);

function RouteFallback() {
  return (
    <div className="flex items-center justify-center min-h-[50vh] text-slate-400">
      <I.loader size={24} className="animate-spin" />
    </div>
  );
}

/**
 * On the apex domain, every path other than `/` belongs on the app subdomain.
 * Do a full-page replace so auth cookies are issued on the right host.
 */
function ApexRedirect() {
  const location = useLocation();
  useEffect(() => {
    const target = `${appOrigin()}${location.pathname}${location.search}${location.hash}`;
    window.location.replace(target);
  }, [location]);
  return <RouteFallback />;
}

export function App() {
  return (
    <BrowserRouter>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <Toaster position="top-right" richColors closeButton />
          {isApex() ? <ApexRoutes /> : <AppRoutes />}
        </AuthProvider>
      </QueryClientProvider>
    </BrowserRouter>
  );
}

function ApexRoutes() {
  return (
    <Routes>
      <Route
        path="/"
        element={
          <Suspense fallback={<RouteFallback />}>
            <Landing />
          </Suspense>
        }
      />
      <Route path="*" element={<ApexRedirect />} />
    </Routes>
  );
}

function AppRoutes() {
  return (
    <Routes>
      {/* Auth screens — only accessible when NOT logged in */}
      <Route element={<PublicOnlyRoute />}>
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/verify" element={<VerifyEmail />} />
        </Route>
      </Route>

      {/* Protected — require auth */}
      <Route element={<ProtectedRoute />}>
        {/* Onboarding — standalone layout (no sidebar) */}
        <Route path="/onboarding" element={<Onboarding />} />

        {/* Storefront page editor — full-screen, no app chrome. Opened in
            its own browser tab from the Storefront section. */}
        <Route
          path="/storefront/editor/:pageId"
          element={
            <Suspense fallback={<RouteFallback />}>
              <StorefrontEditor />
            </Suspense>
          }
        />

        {/* App — sidebar layout */}
        <Route element={<AppLayout />}>
          <Route path="/get-started" element={<GetStarted />} />
          <Route
            path="/"
            element={
              <Suspense fallback={<RouteFallback />}>
                <Dashboard />
              </Suspense>
            }
          />
          <Route
            path="/expenses"
            element={
              <Suspense fallback={<RouteFallback />}>
                <Expenses />
              </Suspense>
            }
          />
          <Route
            path="/purchase-orders"
            element={
              <Suspense fallback={<RouteFallback />}>
                <PurchaseOrders />
              </Suspense>
            }
          />
          <Route
            path="/inventory"
            element={
              <Suspense fallback={<RouteFallback />}>
                <Inventory />
              </Suspense>
            }
          />
          <Route
            path="/products"
            element={
              <Suspense fallback={<RouteFallback />}>
                <Products />
              </Suspense>
            }
          />
          <Route
            path="/customers"
            element={
              <Suspense fallback={<RouteFallback />}>
                <Customers />
              </Suspense>
            }
          />
          <Route
            path="/customers/:id"
            element={
              <Suspense fallback={<RouteFallback />}>
                <CustomerDetail />
              </Suspense>
            }
          />
          <Route
            path="/customer-segments"
            element={
              <Suspense fallback={<RouteFallback />}>
                <Segments />
              </Suspense>
            }
          />
          <Route
            path="/campaigns"
            element={
              <Suspense fallback={<RouteFallback />}>
                <Campaigns />
              </Suspense>
            }
          />
          <Route
            path="/storefront"
            element={
              <Suspense fallback={<RouteFallback />}>
                <Storefront />
              </Suspense>
            }
          />
          <Route
            path="/discount-codes"
            element={
              <Suspense fallback={<RouteFallback />}>
                <Discounts />
              </Suspense>
            }
          />
          <Route
            path="/orders"
            element={
              <Suspense fallback={<RouteFallback />}>
                <Orders />
              </Suspense>
            }
          />
          <Route
            path="/orders/:id"
            element={
              <Suspense fallback={<RouteFallback />}>
                <Orders />
              </Suspense>
            }
          />
          <Route
            path="/invoices"
            element={
              <Suspense fallback={<RouteFallback />}>
                <Invoices />
              </Suspense>
            }
          />
          <Route
            path="/invoices/new"
            element={
              <Suspense fallback={<RouteFallback />}>
                <InvoiceEditorPage />
              </Suspense>
            }
          />
          <Route
            path="/invoices/:id"
            element={
              <Suspense fallback={<RouteFallback />}>
                <InvoiceDetailPage />
              </Suspense>
            }
          />
          <Route
            path="/invoices/:id/edit"
            element={
              <Suspense fallback={<RouteFallback />}>
                <InvoiceEditorPage />
              </Suspense>
            }
          />
          <Route
            path="/pos"
            element={
              <Suspense fallback={<RouteFallback />}>
                <PointOfSale />
              </Suspense>
            }
          />
          <Route path="/banking" element={<Placeholder title="Banking" />} />
          <Route
            path="/accounts"
            element={
              <Suspense fallback={<RouteFallback />}>
                <Accounts />
              </Suspense>
            }
          />
          <Route
            path="/reports"
            element={
              <Suspense fallback={<RouteFallback />}>
                <Reports />
              </Suspense>
            }
          />
          <Route
            path="/reports/trial-balance"
            element={
              <Suspense fallback={<RouteFallback />}>
                <TrialBalancePage />
              </Suspense>
            }
          />
          <Route
            path="/reports/balance-sheet"
            element={
              <Suspense fallback={<RouteFallback />}>
                <BalanceSheetPage />
              </Suspense>
            }
          />
          <Route
            path="/reports/profit-and-loss"
            element={
              <Suspense fallback={<RouteFallback />}>
                <ProfitAndLossPage />
              </Suspense>
            }
          />
          <Route
            path="/reports/cash-flow"
            element={
              <Suspense fallback={<RouteFallback />}>
                <CashFlowPage />
              </Suspense>
            }
          />
          <Route
            path="/reports/bas"
            element={
              <Suspense fallback={<RouteFallback />}>
                <BasPage />
              </Suspense>
            }
          />
          <Route
            path="/payroll"
            element={
              <Suspense fallback={<RouteFallback />}>
                <Payroll />
              </Suspense>
            }
          />
          <Route
            path="/payroll/payruns"
            element={
              <Suspense fallback={<RouteFallback />}>
                <Payroll />
              </Suspense>
            }
          />
          <Route
            path="/payroll/employees"
            element={
              <Suspense fallback={<RouteFallback />}>
                <Payroll />
              </Suspense>
            }
          />
          <Route
            path="/settings"
            element={
              <Suspense fallback={<RouteFallback />}>
                <SettingsPage />
              </Suspense>
            }
          />
          <Route path="/billing" element={<Navigate to="/settings?tab=billing" replace />} />
          <Route path="/settings/business" element={<Navigate to="/settings?tab=general" replace />} />
          <Route path="/settings/members" element={<Navigate to="/settings?tab=members" replace />} />
          <Route path="/settings/security" element={<Navigate to="/settings?tab=security" replace />} />
        </Route>
      </Route>

      {/* Public routes — no auth needed, no guard */}
      <Route
        path="/welcome"
        element={
          <Suspense fallback={<RouteFallback />}>
            <Landing />
          </Suspense>
        }
      />
      {/* Public storefront site (home, product, category, custom page, cart,
          checkout) — visitor-facing, no auth. Tenant = the :slug segment. */}
      <Route
        path="/store/*"
        element={
          <Suspense fallback={<RouteFallback />}>
            <PublicStore />
          </Suspense>
        }
      />

      {/* Public invoice payment page (no auth) — from the email "Pay now" link. */}
      <Route
        path="/invoices/pay/:token"
        element={
          <Suspense fallback={<RouteFallback />}>
            <InvoicePay />
          </Suspense>
        }
      />

      {/* Public unsubscribe confirmation (no auth) — from a campaign footer link. */}
      <Route
        path="/unsubscribe"
        element={
          <Suspense fallback={<RouteFallback />}>
            <UnsubscribePage />
          </Suspense>
        }
      />

      {/* 404 */}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

function Placeholder({ title }) {
  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
      <p className="text-slate-500 mt-1">This page is under development.</p>
    </div>
  );
}

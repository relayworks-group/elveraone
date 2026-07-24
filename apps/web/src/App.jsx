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
const Crm = lazy(() => import('@/features/crm/Crm').then((m) => ({ default: m.Crm })));
const Campaigns = lazy(() =>
  import('@/features/campaigns/Campaigns').then((m) => ({ default: m.Campaigns })),
);
const Expenses = lazy(() => import('@/features/expenses/Expenses').then((m) => ({ default: m.Expenses })));
const PurchaseOrders = lazy(() =>
  import('@/features/purchase-orders/PurchaseOrders').then((m) => ({ default: m.PurchaseOrders })),
);
const Pos = lazy(() => import('@/features/pos/Pos').then((m) => ({ default: m.Pos })));
const Payroll = lazy(() => import('@/features/payroll/Payroll').then((m) => ({ default: m.Payroll })));
const Unsubscribe = lazy(() => import('@/features/Unsubscribe').then((m) => ({ default: m.Unsubscribe })));
// Public, visitor-facing storefront site (no auth). Self-contained nested router.
const PublicStore = lazy(() =>
  import('@/features/public-store/PublicStoreRoutes').then((m) => ({ default: m.PublicStoreRoutes })),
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
          <Route path="/inventory" element={<Placeholder title="Inventory" />} />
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
                <Crm />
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
          <Route path="/orders" element={<Placeholder title="Orders" />} />
          <Route path="/invoices" element={<Placeholder title="Invoices" />} />
          <Route
            path="/pos"
            element={
              <Suspense fallback={<RouteFallback />}>
                <Pos />
              </Suspense>
            }
          />
          <Route path="/banking" element={<Placeholder title="Banking" />} />
          <Route path="/accounts" element={<Placeholder title="Chart of Accounts" />} />
          <Route path="/reports" element={<Placeholder title="Reports" />} />
          {['/payroll/staff', '/payroll/payruns', '/payroll/super'].map((p) => (
            <Route
              key={p}
              path={p}
              element={
                <Suspense fallback={<RouteFallback />}>
                  <Payroll />
                </Suspense>
              }
            />
          ))}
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
      {/* Public marketing unsubscribe confirmation (token in the URL). */}
      <Route
        path="/unsubscribe"
        element={
          <Suspense fallback={<RouteFallback />}>
            <Unsubscribe />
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

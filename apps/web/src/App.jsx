import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { queryClient } from '@/lib/query-client';
import { AuthProvider } from '@/lib/auth';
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

function RouteFallback() {
  return (
    <div className="flex items-center justify-center min-h-[50vh] text-slate-400">
      <I.loader size={24} className="animate-spin" />
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <Toaster position="top-right" richColors closeButton />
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
                <Route path="/expenses" element={<Placeholder title="Expenses" />} />
                <Route path="/inventory" element={<Placeholder title="Inventory" />} />
                <Route path="/products" element={<Placeholder title="Products" />} />
                <Route path="/customers" element={<Placeholder title="Customers" />} />
                <Route path="/campaigns" element={<Placeholder title="Email & SMS" />} />
                <Route path="/storefront" element={<Placeholder title="Storefront" />} />
                <Route path="/discount-codes" element={<Placeholder title="Discount Codes" />} />
                <Route path="/orders" element={<Placeholder title="Orders" />} />
                <Route path="/invoices" element={<Placeholder title="Invoices" />} />
                <Route path="/pos" element={<Placeholder title="Point of Sale" />} />
                <Route path="/banking" element={<Placeholder title="Banking" />} />
                <Route path="/accounts" element={<Placeholder title="Chart of Accounts" />} />
                <Route path="/reports" element={<Placeholder title="Reports" />} />
                <Route path="/payroll/staff" element={<Placeholder title="Staff Members" />} />
                <Route path="/payroll/payruns" element={<Placeholder title="Payrun" />} />
                <Route path="/payroll/super" element={<Placeholder title="Superannuation" />} />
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
            {/* <Route path="/storefront/:slug" element={<Storefront />} /> */}
            {/* <Route path="/product/:slug" element={<ProductDetail />} /> */}
            {/* <Route path="/cart" element={<Cart />} /> */}
            {/* <Route path="/checkout" element={<Checkout />} /> */}

            {/* 404 */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </QueryClientProvider>
    </BrowserRouter>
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

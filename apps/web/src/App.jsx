import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'sonner';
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
import { SettingsPage } from '@/features/settings/SettingsPage';

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Toaster position="top-right" richColors />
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
              <Route path="/" element={
                <div className="p-6">
                  <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
                  <p className="text-slate-500 mt-1">Coming soon.</p>
                </div>
              } />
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
              <Route path="/banking" element={<Placeholder title="Bank Reconciliation" />} />
              <Route path="/accounts" element={<Placeholder title="Chart of Accounts" />} />
              <Route path="/reports/trial-balance" element={<Placeholder title="Trial Balance" />} />
              <Route path="/reports/profit-and-loss" element={<Placeholder title="Profit & Loss" />} />
              <Route path="/reports/balance-sheet" element={<Placeholder title="Balance Sheet" />} />
              <Route path="/reports/cash-flow" element={<Placeholder title="Cash Flow" />} />
              <Route path="/reports/bas" element={<Placeholder title="Business Activity Statement" />} />
              <Route path="/payroll/staff" element={<Placeholder title="Staff Members" />} />
              <Route path="/payroll/payruns" element={<Placeholder title="Payrun" />} />
              <Route path="/payroll/super" element={<Placeholder title="Superannuation" />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/billing" element={<Navigate to="/settings?tab=billing" replace />} />
              <Route path="/settings/business" element={<Navigate to="/settings?tab=general" replace />} />
              <Route path="/settings/members" element={<Navigate to="/settings?tab=members" replace />} />
              <Route path="/settings/security" element={<Navigate to="/settings?tab=security" replace />} />
            </Route>
          </Route>

          {/* Public routes — no auth needed, no guard */}
          {/* <Route path="/storefront/:slug" element={<Storefront />} /> */}
          {/* <Route path="/product/:slug" element={<ProductDetail />} /> */}
          {/* <Route path="/cart" element={<Cart />} /> */}
          {/* <Route path="/checkout" element={<Checkout />} /> */}

          {/* 404 */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </AuthProvider>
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

import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from '@/lib/auth';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { PublicOnlyRoute } from '@/components/PublicOnlyRoute';
import { AuthLayout } from '@/layouts/AuthLayout';
import { Login } from '@/features/auth/Login';
import { Register } from '@/features/auth/Register';
import { ForgotPassword } from '@/features/auth/ForgotPassword';
import { ResetPassword } from '@/features/auth/ResetPassword';
import { VerifyEmail } from '@/features/auth/VerifyEmail';
import { Onboarding } from '@/features/onboarding/Onboarding';
import { GetStarted } from '@/features/onboarding/GetStarted';
import { NotFound } from '@/features/NotFound';

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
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
            <Route path="/onboarding" element={<Onboarding />} />
            <Route path="/get-started" element={<GetStarted />} />

            {/* App routes (placeholder) */}
            <Route path="/" element={
              <div className="min-h-screen flex items-center justify-center bg-gray-50">
                <div className="text-center">
                  <h1 className="text-3xl font-bold text-gray-900">Elvera</h1>
                  <p className="mt-2 text-gray-600">Dashboard coming soon.</p>
                </div>
              </div>
            } />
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

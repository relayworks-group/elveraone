import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthLayout } from '@/layouts/AuthLayout';
import { Login } from '@/features/auth/Login';
import { Register } from '@/features/auth/Register';
import { ForgotPassword } from '@/features/auth/ForgotPassword';
import { ResetPassword } from '@/features/auth/ResetPassword';
import { VerifyEmail } from '@/features/auth/VerifyEmail';
import { Onboarding } from '@/features/onboarding/Onboarding';
import { GetStarted } from '@/features/onboarding/GetStarted';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Auth screens — shared layout */}
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/verify" element={<VerifyEmail />} />
        </Route>

        {/* Onboarding — standalone layout */}
        <Route path="/onboarding" element={<Onboarding />} />
        <Route path="/get-started" element={<GetStarted />} />

        {/* Temporary home */}
        <Route path="/" element={
          <div className="min-h-screen flex items-center justify-center bg-gray-50">
            <div className="text-center">
              <h1 className="text-3xl font-bold text-gray-900">Elvera</h1>
              <p className="mt-2 text-gray-600">App is running.</p>
            </div>
          </div>
        } />
      </Routes>
    </BrowserRouter>
  );
}

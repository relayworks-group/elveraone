import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { Loader2 } from 'lucide-react';

/**
 * Guarded route — redirects to /login if not authenticated.
 * If authenticated but no workspace, redirects to /onboarding.
 * If authenticated but email not verified, redirects to /login (verification prompt shows there).
 */
export function ProtectedRoute() {
  const { isLoading, isAuthenticated, emailVerified, hasWorkspace } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Loader2 className="w-7 h-7 animate-spin text-slate-400" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!emailVerified) {
    return <Navigate to="/login" replace />;
  }

  // Onboarding and get-started handle their own workspace checks
  const onboardingPaths = ['/onboarding', '/get-started'];
  if (!hasWorkspace && !onboardingPaths.includes(location.pathname)) {
    return <Navigate to="/onboarding" replace />;
  }

  return <Outlet />;
}

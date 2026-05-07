import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { Loader2 } from 'lucide-react';

/**
 * Route that's only accessible when NOT logged in.
 * If already authenticated, redirects based on state:
 *   - no workspace → /onboarding
 *   - has workspace → /
 */
export function PublicOnlyRoute() {
  const { isLoading, isAuthenticated, hasWorkspace, emailVerified } = useAuth();

  if (isLoading) {
    return (
      <div className="fixed inset-0 bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-white/40" />
      </div>
    );
  }

  if (isAuthenticated && emailVerified) {
    return <Navigate to={hasWorkspace ? '/' : '/onboarding'} replace />;
  }

  return <Outlet />;
}

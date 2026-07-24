import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { I } from '@/components/ui/icon';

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
      <div
        className="fixed inset-0 flex items-center justify-center"
        style={{
          background:
            'radial-gradient(at 30% 20%, oklch(0.25 0.06 260) 0%, transparent 50%), radial-gradient(at 70% 80%, oklch(0.22 0.08 280) 0%, transparent 50%), oklch(0.16 0.02 260)',
        }}
      >
        <I.loader size={28} className="text-white/60 animate-spin" />
      </div>
    );
  }

  if (isAuthenticated && emailVerified) {
    return <Navigate to={hasWorkspace ? '/' : '/onboarding'} replace />;
  }

  return <Outlet />;
}

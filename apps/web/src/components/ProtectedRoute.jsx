import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { Skeleton } from '@/components/ui/skeleton';

function AppSkeleton() {
  return (
    <div className="min-h-screen flex w-full bg-slate-100">
      <div className="hidden lg:flex w-[240px] bg-white border-r border-slate-200 flex-col shrink-0">
        <div className="px-4 h-14 flex items-center gap-2.5 border-b border-slate-100">
          <Skeleton className="w-7 h-7 rounded-lg" />
          <Skeleton className="w-24 h-3 rounded" />
        </div>
        <div className="p-2.5 space-y-5 mt-2">
          {[2, 2, 5, 3, 6, 3].map((count, i) => (
            <div key={i} className="space-y-1.5">
              {i > 0 && <Skeleton className="w-16 h-2.5 rounded ml-2.5 mb-2" />}
              {Array.from({ length: count }).map((_, j) => (
                <Skeleton key={j} className="h-7 rounded-lg" />
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="flex-1 flex flex-col">
        <div className="h-14 border-b border-slate-200 bg-white/85 backdrop-blur-md flex items-center justify-between px-5">
          <Skeleton className="w-32 h-4 rounded" />
          <div className="flex items-center gap-3">
            <Skeleton className="w-8 h-8 rounded-lg" />
            <Skeleton className="w-20 h-4 rounded hidden sm:block" />
          </div>
        </div>

        <div className="flex-1 p-5">
          <Skeleton className="w-48 h-7 rounded mb-2" />
          <Skeleton className="w-72 h-4 rounded mb-8" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Skeleton className="h-52 rounded-xl" />
            <Skeleton className="h-52 rounded-xl" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function ProtectedRoute() {
  const { isLoading, hydrating, isAuthenticated, emailVerified, hasWorkspace } = useAuth();
  const location = useLocation();

  if (isLoading || hydrating) {
    return <AppSkeleton />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!emailVerified) {
    return <Navigate to="/login" replace />;
  }

  const onboardingPaths = ['/onboarding', '/get-started'];
  if (!hasWorkspace && !onboardingPaths.includes(location.pathname)) {
    return <Navigate to="/onboarding" replace />;
  }

  return <Outlet />;
}

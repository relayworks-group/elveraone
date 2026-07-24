import { Outlet } from 'react-router-dom';
import { Logo } from '@/components/ui/logo';

export function AuthLayout() {
  return (
    <div
      className="fixed inset-0 overflow-y-auto"
      style={{
        background:
          'radial-gradient(at 30% 20%, oklch(0.25 0.06 260) 0%, transparent 50%), radial-gradient(at 70% 80%, oklch(0.22 0.08 280) 0%, transparent 50%), oklch(0.16 0.02 260)',
      }}
    >
      <div className="flex items-center justify-center min-h-full px-4 py-10">
        <div className="w-full max-w-[380px]">
          <div className="flex items-center justify-center gap-2.5 mb-8">
            <Logo size={36} />
            <span className="text-2xl font-bold text-white tracking-tight">ElveraOne</span>
          </div>
          <Outlet />
          <p className="text-center text-xs text-slate-500 mt-6">
            © {new Date().getFullYear()} ElveraOne. All rights reserved.
          </p>
        </div>
      </div>
    </div>
  );
}

import { Outlet } from 'react-router-dom';

export function AuthLayout() {
  return (
    <div className="fixed inset-0 bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 overflow-y-auto">
      <div className="flex items-center justify-center min-h-full px-4 py-10">
        <div className="w-full max-w-[380px]">
          {/* Logo */}
          <div className="flex items-center justify-center gap-2.5 mb-8">
            <img
              src="/logo.jpg"
              alt="ElveraOne"
              className="w-9 h-9 rounded-lg object-cover"
            />
            <span className="text-2xl font-bold text-white tracking-tight">ElveraOne</span>
          </div>

          <Outlet />

          {/* Footer */}
          <p className="text-center text-xs text-slate-500 mt-6">
            &copy; {new Date().getFullYear()} ElveraOne. All rights reserved.
          </p>
        </div>
      </div>
    </div>
  );
}

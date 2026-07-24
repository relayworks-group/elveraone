import * as React from 'react';
import { cn } from '@/lib/cn';

const NativeSelect = React.forwardRef(({ className, children, ...props }, ref) => (
  <div className={cn('relative', className)}>
    <select
      ref={ref}
      className="flex h-10 w-full appearance-none rounded-lg border border-slate-200 bg-white pl-3.5 pr-9 py-2 text-sm text-slate-900 shadow-[0_1px_2px_rgba(0,0,0,.04)] transition-all hover:border-slate-300 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
      {...props}
    >
      {children}
    </select>
    <svg
      aria-hidden="true"
      className="lc absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
      width={14}
      height={14}
      viewBox="0 0 24 24"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  </div>
));
NativeSelect.displayName = 'NativeSelect';

export { NativeSelect };

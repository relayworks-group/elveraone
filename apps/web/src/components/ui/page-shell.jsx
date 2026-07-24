import * as React from 'react';
import { cn } from '@/lib/cn';

function PageShell({ title, subtitle, actions, children, className }) {
  return (
    <div className={cn('p-5 space-y-4', className)}>
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{title}</h1>
          {subtitle && <p className="text-sm text-slate-500 mt-0.5">{subtitle}</p>}
        </div>
        {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
      </div>
      {children}
    </div>
  );
}

export { PageShell };

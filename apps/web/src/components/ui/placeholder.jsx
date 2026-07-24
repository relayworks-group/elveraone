import * as React from 'react';
import { cn } from '@/lib/cn';

const Placeholder = React.forwardRef(({ label = 'image', className, style, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      'stripe-bg rounded-lg border border-slate-200 flex items-center justify-center text-[10px] uppercase tracking-wider text-slate-400 font-mono',
      className,
    )}
    style={style}
    {...props}
  >
    {label}
  </div>
));
Placeholder.displayName = 'Placeholder';

export { Placeholder };

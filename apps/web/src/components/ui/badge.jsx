import * as React from 'react';
import { cn } from '@/lib/cn';

const tones = {
  slate: 'bg-slate-100 text-slate-700',
  blue: 'bg-blue-100 text-blue-700',
  green: 'bg-emerald-100 text-emerald-700',
  amber: 'bg-amber-100 text-amber-700',
  red: 'bg-red-100 text-red-700',
  purple: 'bg-purple-100 text-purple-700',
  pink: 'bg-pink-100 text-pink-700',
  orange: 'bg-orange-100 text-orange-700',
  cyan: 'bg-cyan-100 text-cyan-700',
  dark: 'bg-slate-900 text-white',
};

const sizes = {
  xs: 'text-[10px] px-1.5 py-0.5',
  sm: 'text-[11px] px-2 py-0.5',
  md: 'text-xs px-2.5 py-1',
};

const Badge = React.forwardRef(({ className, tone = 'slate', size = 'sm', children, ...props }, ref) => (
  <span
    ref={ref}
    className={cn(
      'inline-flex items-center gap-1 font-semibold rounded-full',
      tones[tone],
      sizes[size],
      className,
    )}
    {...props}
  >
    {children}
  </span>
));
Badge.displayName = 'Badge';

export { Badge };

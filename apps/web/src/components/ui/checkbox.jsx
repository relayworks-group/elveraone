import * as React from 'react';
import { cn } from '@/lib/cn';

const Checkbox = React.forwardRef(
  ({ className, checked, onCheckedChange, onChange, label, ...props }, ref) => {
    const handleChange = (e) => {
      onChange?.(e);
      onCheckedChange?.(e.target.checked);
    };
    return (
      <label className={cn('inline-flex items-center gap-2 cursor-pointer select-none', className)}>
        <span
          aria-hidden="true"
          className={cn(
            'w-4 h-4 rounded border flex items-center justify-center transition-colors',
            checked ? 'bg-slate-900 border-slate-900' : 'bg-white border-slate-300 hover:border-slate-400',
          )}
        >
          {checked && (
            <svg className="lc text-white" width={10} height={10} viewBox="0 0 24 24" strokeWidth={3}>
              <path d="M20 6 9 17l-5-5" />
            </svg>
          )}
        </span>
        <input
          ref={ref}
          type="checkbox"
          className="sr-only"
          checked={!!checked}
          onChange={handleChange}
          {...props}
        />
        {label && <span className="text-sm text-slate-700">{label}</span>}
      </label>
    );
  },
);
Checkbox.displayName = 'Checkbox';

export { Checkbox };

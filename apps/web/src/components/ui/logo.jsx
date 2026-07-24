import * as React from 'react';
import { cn } from '@/lib/cn';

const Logo = React.forwardRef(({ size = 36, className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn('rounded-[22%] overflow-hidden shrink-0', className)}
    style={{ width: size, height: size }}
    {...props}
  >
    <img
      src="/elvera-logo.png"
      alt="Elvera"
      width={size}
      height={size}
      style={{ width: size, height: size, display: 'block', objectFit: 'cover' }}
    />
  </div>
));
Logo.displayName = 'Logo';

export { Logo };

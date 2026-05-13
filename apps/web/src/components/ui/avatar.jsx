import * as React from 'react';
import { cn } from '@/lib/cn';

const colors = [
  'bg-blue-600',
  'bg-emerald-600',
  'bg-violet-600',
  'bg-rose-600',
  'bg-amber-600',
  'bg-cyan-600',
  'bg-indigo-600',
  'bg-pink-600',
  'bg-teal-600',
  'bg-orange-600',
  'bg-fuchsia-600',
  'bg-lime-600',
];

function pickColor(name = '') {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
}

function initialsFrom(name = '?') {
  return name
    .split(' ')
    .map((w) => w[0] || '')
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

const Avatar = React.forwardRef(({ name, size = 32, className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      'rounded-full flex items-center justify-center text-white font-semibold shrink-0',
      pickColor(name),
      className,
    )}
    style={{ width: size, height: size, fontSize: size * 0.36 }}
    {...props}
  >
    {initialsFrom(name)}
  </div>
));
Avatar.displayName = 'Avatar';

export { Avatar };

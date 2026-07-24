import { useEffect, useRef, useState } from 'react';
import { isApex } from '@/lib/host';
import { cn } from '@/lib/cn';

/** Logo lockup. On apex points to "/" (Landing). On app subdomain points to "/welcome". */
export function Logo({ size = 32, mark = true, wordmark = true, dark = false }) {
  const fg = dark ? '#f1f5f9' : '#0f172a';
  const href = isApex() ? '/#top' : '/welcome#top';
  return (
    <a href={href} className="inline-flex items-center gap-2.5 group">
      {mark && (
        <span className="rounded-[22%] overflow-hidden shrink-0" style={{ width: size, height: size }}>
          <img
            src="/elvera-logo.png"
            alt=""
            width={size}
            height={size}
            style={{ width: size, height: size, display: 'block', objectFit: 'cover' }}
          />
        </span>
      )}
      {wordmark && (
        <span
          className="text-[18px] font-bold tracking-tight"
          style={{ color: fg, letterSpacing: '-0.02em' }}
        >
          ElveraOne
        </span>
      )}
    </a>
  );
}

/** Landing-specific button — distinct from app `Button` because variants
 *  here (white, outline-dark, ghost-dark) only make sense over marketing surfaces. */
export function Btn({
  variant = 'primary',
  size = 'md',
  children,
  className = '',
  icon,
  iconRight,
  ...rest
}) {
  const sizes = {
    sm: 'h-8 px-3 text-[12px] rounded-lg gap-1.5',
    md: 'h-10 px-4 text-[13px] rounded-lg gap-2',
    lg: 'h-12 px-5 text-[14px] rounded-xl gap-2',
  };
  const variants = {
    primary:
      'bg-[var(--accent)] text-white shadow-[0_1px_2px_rgba(0,0,0,.08),0_4px_12px_-2px_var(--accent-ring)] hover:brightness-110',
    dark: 'bg-slate-900 text-white hover:bg-slate-800 shadow-[0_1px_2px_rgba(0,0,0,.1)]',
    outline:
      'border border-slate-200 bg-white text-slate-900 hover:bg-slate-50 hover:border-slate-300 shadow-[0_1px_2px_rgba(0,0,0,.04)]',
    'outline-dark':
      'border border-white/15 bg-white/[0.04] text-white hover:bg-white/[0.08] hover:border-white/25 backdrop-blur',
    ghost: 'text-slate-700 hover:bg-slate-100',
    'ghost-dark': 'text-slate-300 hover:bg-white/10',
    white: 'bg-white text-slate-900 hover:bg-slate-100 shadow-[0_1px_2px_rgba(0,0,0,.1)]',
  };
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center font-semibold whitespace-nowrap transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/40',
        sizes[size],
        variants[variant],
        className,
      )}
      {...rest}
    >
      {icon}
      {children}
      {iconRight}
    </button>
  );
}

/** Eyebrow pill. */
export function Pill({ children, tone = 'soft', className = '' }) {
  const tones = {
    soft: 'bg-slate-100 text-slate-700 border border-slate-200/70',
    accent: 'bg-[var(--accent-soft)] text-[var(--accent-fg)] border border-[var(--accent)]/15',
    dark: 'bg-white/[0.06] text-slate-200 border border-white/10',
    live: 'bg-emerald-50 text-emerald-700 border border-emerald-200/70',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 h-6 rounded-full text-[11px] font-semibold tracking-tight',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Section wrapper with eyebrow + title + sub. */
export function Section({
  id,
  eyebrow,
  title,
  kicker,
  sub,
  dark,
  className = '',
  children,
  align = 'center',
  maxW = 'max-w-7xl',
}) {
  return (
    <section id={id} className={cn('relative px-6 md:px-10 py-20 md:py-28', className)}>
      <div className={cn('mx-auto', maxW)}>
        {(eyebrow || title || sub) && (
          <div
            className={cn(
              'mb-12 md:mb-16',
              align === 'center' ? 'text-center mx-auto max-w-2xl' : 'max-w-3xl',
            )}
          >
            {eyebrow && (
              <Pill tone={dark ? 'dark' : 'accent'} className="mb-4">
                {eyebrow}
              </Pill>
            )}
            {kicker && (
              <p
                className={cn(
                  'text-xs font-mono uppercase tracking-[0.15em] mb-3',
                  dark ? 'text-slate-500' : 'text-slate-500',
                )}
              >
                {kicker}
              </p>
            )}
            {title && (
              <h2
                className={cn(
                  'text-[34px] md:text-[44px] font-bold tracking-tight leading-[1.05]',
                  dark ? 'text-white' : 'text-slate-900',
                )}
                style={{ letterSpacing: '-0.025em' }}
              >
                {title}
              </h2>
            )}
            {sub && (
              <p
                className={cn(
                  'text-[16px] md:text-[17px] leading-relaxed mt-4',
                  dark ? 'text-slate-400' : 'text-slate-600',
                )}
              >
                {sub}
              </p>
            )}
          </div>
        )}
        {children}
      </div>
    </section>
  );
}

export function Card({ className = '', children, hover, dark, ...rest }) {
  const base = dark
    ? 'bg-white/[0.03] border border-white/[0.08] backdrop-blur-sm'
    : 'bg-white border border-slate-200/70 shadow-[0_1px_2px_rgba(15,23,42,.04)]';
  return (
    <div
      className={cn(
        'rounded-2xl',
        base,
        hover && 'transition-all hover:-translate-y-0.5 hover:shadow-[0_10px_30px_-12px_rgba(15,23,42,.18)]',
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}

export function Badge({ children, tone = 'slate', className = '' }) {
  const tones = {
    slate: 'bg-slate-100 text-slate-700',
    green: 'bg-emerald-100 text-emerald-700',
    amber: 'bg-amber-100 text-amber-700',
    red: 'bg-red-100 text-red-700',
    blue: 'bg-blue-100 text-blue-700',
    purple: 'bg-purple-100 text-purple-700',
    accent: 'bg-[var(--accent-soft)] text-[var(--accent-fg)]',
    dark: 'bg-slate-900 text-white',
    outline: 'border border-slate-200 text-slate-600 bg-white',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 px-1.5 h-5 rounded-md text-[10px] font-semibold uppercase tracking-wide',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export const fmt = {
  money: (n) => '$' + n.toLocaleString('en-US', { maximumFractionDigits: 0 }),
  moneyFull: (n) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
};

export function Sparkline({
  points,
  color = 'currentColor',
  width = 100,
  height = 32,
  fill = true,
  strokeWidth = 1.5,
}) {
  if (!points?.length) return null;
  const max = Math.max(...points);
  const min = Math.min(...points);
  const range = max - min || 1;
  const step = width / (points.length - 1);
  const d = points
    .map((v, i) => `${i ? 'L' : 'M'} ${i * step} ${height - ((v - min) / range) * height * 0.85 - 2}`)
    .join(' ');
  const fillD = `${d} L ${width} ${height} L 0 ${height} Z`;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="block">
      {fill && <path d={fillD} fill={color} opacity="0.12" />}
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Animated number — counts up when it scrolls into view. */
export function Counter({ value, prefix = '', suffix = '', decimals = 0, duration = 1500 }) {
  const [v, setV] = useState(0);
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let triggered = false;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !triggered) {
          triggered = true;
          const start = performance.now();
          const tick = (t) => {
            const p = Math.min((t - start) / duration, 1);
            const eased = 1 - Math.pow(1 - p, 3);
            setV(value * eased);
            if (p < 1) requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        }
      },
      { threshold: 0.3 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [value, duration]);
  return (
    <span ref={ref}>
      {prefix}
      {v.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}
      {suffix}
    </span>
  );
}

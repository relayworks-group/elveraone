import * as React from 'react';
import { cn } from '@/lib/cn';
import { I } from '@/components/ui/icon';

const SIZES = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-2xl',
};

const TONES = {
  slate: 'bg-slate-100 text-slate-700',
  red: 'bg-red-50 text-red-600',
  amber: 'bg-amber-50 text-amber-600',
  blue: 'bg-blue-50 text-blue-600',
  emerald: 'bg-emerald-50 text-emerald-600',
};

export function Modal({
  open,
  onClose,
  title,
  description,
  icon,
  tone = 'slate',
  size = 'md',
  footer,
  children,
}) {
  React.useEffect(() => {
    if (!open) return;
    const handler = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', handler);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handler);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center px-4 anim-fade"
      role="dialog"
      aria-modal="true"
    >
      <div
        className="absolute inset-0 bg-slate-950/40 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={cn(
          'relative w-full bg-white rounded-2xl shadow-2xl border border-slate-200 anim-slide-up',
          SIZES[size],
        )}
      >
        <div className="p-6">
          {icon && (
            <div className={cn('w-10 h-10 rounded-full flex items-center justify-center mb-4', TONES[tone])}>
              {icon}
            </div>
          )}
          <div className="flex items-start justify-between gap-4 mb-1">
            <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
            <button
              type="button"
              onClick={onClose}
              className="p-1 -m-1 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-700"
              aria-label="Close"
            >
              <I.x size={16} />
            </button>
          </div>
          {description && <p className="text-sm text-slate-500 leading-relaxed">{description}</p>}
          {children && <div className={description ? 'mt-4' : 'mt-3'}>{children}</div>}
        </div>
        {footer && (
          <div className="px-6 py-4 bg-slate-50 rounded-b-2xl flex items-center justify-end gap-2 border-t border-slate-100">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

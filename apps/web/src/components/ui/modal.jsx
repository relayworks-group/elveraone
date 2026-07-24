import * as React from 'react';
import { createPortal } from 'react-dom';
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

  // Portal to document.body so the modal escapes any nested stacking
  // context (AppLayout's <main> scrollport creates one — without
  // the portal, z-[100] only applies inside main and the fixed top
  // header sits above our backdrop, leaving a visible band on top).
  const content = (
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
      {/* Flex column capped to the viewport: header + footer stay pinned,
          the body scrolls when content is taller than the screen (e.g. the
          Add-section picker). */}
      <div
        className={cn(
          'relative w-full bg-white rounded-2xl shadow-2xl border border-slate-200 anim-slide-up flex flex-col max-h-[85vh]',
          SIZES[size],
        )}
      >
        <div className={cn('px-6 pt-6 shrink-0', !children && 'pb-6')}>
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
        </div>
        {children && (
          <div className={cn('px-6 pb-6 overflow-y-auto min-h-0', description ? 'mt-4' : 'mt-3')}>
            {children}
          </div>
        )}
        {footer && (
          <div className="shrink-0 px-6 py-4 bg-slate-50 rounded-b-2xl flex items-center justify-end gap-2 border-t border-slate-100">
            {footer}
          </div>
        )}
      </div>
    </div>
  );

  return createPortal(content, document.body);
}

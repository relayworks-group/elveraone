import * as React from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/cn';
import { I } from '@/components/ui/icon';

const WIDTHS = {
  md: 'max-w-md',
  lg: 'max-w-xl',
  xl: 'max-w-2xl',
};

/**
 * Right-hand slide-over drawer. Mirrors the Modal portal strategy so it
 * escapes the AppLayout <main> stacking context.
 */
export function SlideOver({ open, onClose, title, description, icon, width = 'lg', footer, children }) {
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

  const content = (
    <div className="fixed inset-0 z-[100] flex justify-end anim-fade" role="dialog" aria-modal="true">
      <div
        className="absolute inset-0 bg-slate-950/40 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={cn(
          'relative w-full bg-slate-50 shadow-2xl border-l border-slate-200 anim-slide-right flex flex-col h-full',
          WIDTHS[width],
        )}
      >
        <div className="shrink-0 px-5 py-4 bg-white border-b border-slate-100 flex items-start gap-3">
          {icon && (
            <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
              {icon}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-bold text-slate-900 tracking-tight truncate">{title}</h3>
            {description && <p className="text-[12px] text-slate-500 truncate">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 -m-1 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-700"
            aria-label="Close"
          >
            <I.x size={16} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
        {footer && (
          <div className="shrink-0 px-5 py-3.5 bg-white border-t border-slate-100 flex items-center justify-end gap-2">
            {footer}
          </div>
        )}
      </div>
    </div>
  );

  return createPortal(content, document.body);
}

import { Card } from '@/components/ui/card';

export function SettingsCard({ title, desc, action, children, className = '' }) {
  return (
    <Card className={`p-5 mb-4 ${className}`}>
      {(title || action) && (
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {title && <p className="text-sm font-semibold text-slate-900">{title}</p>}
            {desc && <p className="text-xs text-slate-500 mt-0.5">{desc}</p>}
          </div>
          {action}
        </div>
      )}
      <div className={title || desc ? 'mt-4' : ''}>{children}</div>
    </Card>
  );
}

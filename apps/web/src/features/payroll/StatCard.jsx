import { Card } from '@/components/ui/card';
import { cn } from '@/lib/cn';

const TONES = {
  slate: 'bg-slate-100 text-slate-700',
  blue: 'bg-blue-50 text-blue-600',
  green: 'bg-emerald-50 text-emerald-600',
  amber: 'bg-amber-50 text-amber-600',
  purple: 'bg-purple-50 text-purple-600',
};

export function StatCard({ label, value, sub, icon: Ic, tone = 'slate' }) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between mb-1">
        <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-500">{label}</p>
        <div className={cn('w-9 h-9 rounded-lg flex items-center justify-center', TONES[tone])}>
          <Ic size={18} />
        </div>
      </div>
      <p className="text-[26px] font-bold text-slate-900 leading-none tracking-tight tabular-nums">{value}</p>
      {sub && <p className="text-[11px] text-slate-500 mt-1.5">{sub}</p>}
    </Card>
  );
}

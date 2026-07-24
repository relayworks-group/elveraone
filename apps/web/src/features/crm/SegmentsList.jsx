import { useSegments, flattenSegments } from '@/lib/queries/customer-segment';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { I } from '@/components/ui/icon';

export function SegmentsList({ workspaceId, onCreate, onOpen }) {
  const query = useSegments(workspaceId, { limit: 100 });
  const segments = flattenSegments(query);

  if (query.isLoading) {
    return (
      <Card className="p-12 flex items-center justify-center text-slate-400">
        <I.refresh size={20} className="animate-spin" />
      </Card>
    );
  }

  if (segments.length === 0) {
    return (
      <Card className="p-12 text-center">
        <I.target size={28} className="text-slate-300 mx-auto mb-3" />
        <p className="text-sm font-semibold text-slate-900">No segments yet</p>
        <p className="text-xs text-slate-500 mt-1 mb-4">
          Group customers by rules (dynamic) or hand-pick them (static) to target campaigns.
        </p>
        <Button size="sm" variant="primary" onClick={onCreate}>
          <I.plus size={14} /> Create segment
        </Button>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {segments.map((s) => (
        <Card
          key={s.id}
          className="p-4 cursor-pointer hover:border-slate-300 transition-colors"
          onClick={() => onOpen(s)}
        >
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">{s.name}</h3>
            <Badge tone={s.kind === 'dynamic' ? 'blue' : 'purple'} size="xs">
              {s.kind}
            </Badge>
          </div>
          {s.description && <p className="text-xs text-slate-500 mt-1 line-clamp-2">{s.description}</p>}
          <div className="mt-3 flex items-center gap-1 text-[11px] text-slate-400">
            <I.users size={12} /> {s.kind === 'dynamic' ? 'Rule-based audience' : 'Hand-picked members'}
          </div>
        </Card>
      ))}
    </div>
  );
}

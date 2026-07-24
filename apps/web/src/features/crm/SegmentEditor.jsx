import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  useSegmentPreview,
  useSegmentMembers,
  useAddSegmentMembers,
  useRemoveSegmentMembers,
} from '@/lib/queries/customer-segment';
import { useCustomers, flattenCustomers } from '@/lib/queries/customer';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { NativeSelect } from '@/components/ui/native-select';
import { Badge } from '@/components/ui/badge';
import { I } from '@/components/ui/icon';

function num(v) {
  if (v === '' || v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function criteriaFrom(segment) {
  const c = segment?.criteria || {};
  return {
    match: c.match || 'all',
    min_total_spent: c.min_total_spent ?? '',
    max_total_spent: c.max_total_spent ?? '',
    min_orders_count: c.min_orders_count ?? '',
    max_orders_count: c.max_orders_count ?? '',
    tagsText: Array.isArray(c.tags_any) ? c.tags_any.join(', ') : '',
    unsubscribed: c.unsubscribed === true ? 'yes' : c.unsubscribed === false ? 'no' : 'any',
  };
}

function buildCriteria(f) {
  const out = { match: f.match };
  if (num(f.min_total_spent) != null) out.min_total_spent = num(f.min_total_spent);
  if (num(f.max_total_spent) != null) out.max_total_spent = num(f.max_total_spent);
  if (num(f.min_orders_count) != null) out.min_orders_count = num(f.min_orders_count);
  if (num(f.max_orders_count) != null) out.max_orders_count = num(f.max_orders_count);
  const tags = f.tagsText
    ? f.tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
    : [];
  if (tags.length) out.tags_any = tags;
  if (f.unsubscribed === 'yes') out.unsubscribed = true;
  if (f.unsubscribed === 'no') out.unsubscribed = false;
  return out;
}

export function SegmentEditor({ workspaceId, segment, onCancel, onSave, saving }) {
  const isEdit = !!segment;
  const [name, setName] = useState(segment?.name || '');
  const [description, setDescription] = useState(segment?.description || '');
  const [kind, setKind] = useState(segment?.kind || 'dynamic');
  const [crit, setCrit] = useState(criteriaFrom(segment));

  const setC = (k, v) => setCrit((prev) => ({ ...prev, [k]: v }));

  const submit = (e) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Give the segment a name');
      return;
    }
    const payload = { name: name.trim(), description: description.trim() || null, kind };
    payload.criteria = kind === 'dynamic' ? buildCriteria(crit) : null;
    onSave(payload);
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900"
        >
          <I.arrowLeft size={15} /> Back
        </button>
        <div className="flex items-center gap-2">
          <Button type="button" size="md" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" size="md" variant="primary" disabled={saving}>
            {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create segment'}
          </Button>
        </div>
      </div>

      <Card className="p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-700">Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. VIP customers" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-700">Type</Label>
            <NativeSelect value={kind} onChange={(e) => setKind(e.target.value)} disabled={isEdit}>
              <option value="dynamic">Dynamic (rule-based)</option>
              <option value="static">Static (hand-picked)</option>
            </NativeSelect>
            {isEdit && <p className="text-[11px] text-slate-400">Type can&rsquo;t change after creation.</p>}
          </div>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs font-medium text-slate-700">Description</Label>
          <Textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What this segment is for…"
          />
        </div>
      </Card>

      {kind === 'dynamic' ? (
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Rules</h3>
            {isEdit && <SegmentPreview workspaceId={workspaceId} id={segment.id} />}
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-700">Match</Label>
            <NativeSelect value={crit.match} onChange={(e) => setC('match', e.target.value)}>
              <option value="all">All rules (AND)</option>
              <option value="any">Any rule (OR)</option>
            </NativeSelect>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <RangeField
              label="Total spent ≥"
              value={crit.min_total_spent}
              onChange={(v) => setC('min_total_spent', v)}
            />
            <RangeField
              label="Total spent ≤"
              value={crit.max_total_spent}
              onChange={(v) => setC('max_total_spent', v)}
            />
            <RangeField
              label="Orders ≥"
              value={crit.min_orders_count}
              onChange={(v) => setC('min_orders_count', v)}
            />
            <RangeField
              label="Orders ≤"
              value={crit.max_orders_count}
              onChange={(v) => setC('max_orders_count', v)}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-700">Has any of these tags</Label>
            <Input
              value={crit.tagsText}
              onChange={(e) => setC('tagsText', e.target.value)}
              placeholder="vip, wholesale"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-700">Marketing status</Label>
            <NativeSelect value={crit.unsubscribed} onChange={(e) => setC('unsubscribed', e.target.value)}>
              <option value="any">Any</option>
              <option value="no">Subscribed only</option>
              <option value="yes">Unsubscribed only</option>
            </NativeSelect>
          </div>
          <p className="text-[11px] text-slate-400">
            Leave a rule blank to ignore it. An empty ruleset matches every customer.
          </p>
        </Card>
      ) : isEdit ? (
        <StaticMembers workspaceId={workspaceId} segmentId={segment.id} />
      ) : (
        <Card className="p-5">
          <p className="text-sm text-slate-500">
            Save this static segment first, then reopen it to hand-pick members.
          </p>
        </Card>
      )}
    </form>
  );
}

function RangeField({ label, value, onChange }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium text-slate-700">{label}</Label>
      <Input type="number" value={value} onChange={(e) => onChange(e.target.value)} placeholder="—" />
    </div>
  );
}

function SegmentPreview({ workspaceId, id }) {
  const { data, isLoading } = useSegmentPreview(workspaceId, id);
  return (
    <Badge tone="blue" size="sm">
      <I.users size={11} /> {isLoading ? '…' : `${data?.count ?? 0} match`}
    </Badge>
  );
}

// ── Static-segment member management ──
function StaticMembers({ workspaceId, segmentId }) {
  const { data: members = [], isLoading } = useSegmentMembers(workspaceId, segmentId);
  const addMembers = useAddSegmentMembers(workspaceId, segmentId);
  const removeMembers = useRemoveSegmentMembers(workspaceId, segmentId);

  const [search, setSearch] = useState('');
  const customersQuery = useCustomers(workspaceId, { q: search || undefined, limit: 20 });
  const candidates = flattenCustomers(customersQuery);
  const memberIds = useMemo(() => new Set(members.map((m) => m.id)), [members]);

  const add = async (id) => {
    try {
      await addMembers.mutateAsync([id]);
      toast.success('Added to segment');
    } catch (err) {
      toast.error(err.message || 'Failed to add');
    }
  };
  const remove = async (id) => {
    try {
      await removeMembers.mutateAsync([id]);
      toast.success('Removed from segment');
    } catch (err) {
      toast.error(err.message || 'Failed to remove');
    }
  };

  return (
    <Card className="p-5 space-y-4">
      <h3 className="text-sm font-semibold text-slate-900">Members ({members.length})</h3>

      {isLoading ? (
        <div className="flex justify-center py-4 text-slate-400">
          <I.refresh size={16} className="animate-spin" />
        </div>
      ) : members.length === 0 ? (
        <p className="text-sm text-slate-400">No members yet — search below to add customers.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {members.map((m) => (
            <li key={m.id} className="flex items-center justify-between py-2">
              <div>
                <span className="text-sm font-medium text-slate-900">{m.name || m.email || 'Customer'}</span>
                {m.email && <span className="text-[11px] text-slate-400 ml-2">{m.email}</span>}
              </div>
              <button
                type="button"
                onClick={() => remove(m.id)}
                className="text-slate-400 hover:text-red-600"
                title="Remove"
              >
                <I.x size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="pt-2 border-t border-slate-100 space-y-2">
        <Label className="text-xs font-medium text-slate-700">Add customers</Label>
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search customers…" />
        {search && (
          <ul className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
            {candidates
              .filter((c) => !memberIds.has(c.id))
              .map((c) => (
                <li key={c.id} className="flex items-center justify-between py-2">
                  <span className="text-sm text-slate-700">{c.name || c.email || 'Customer'}</span>
                  <Button type="button" size="sm" variant="outline" onClick={() => add(c.id)}>
                    <I.plus size={12} /> Add
                  </Button>
                </li>
              ))}
          </ul>
        )}
      </div>
    </Card>
  );
}

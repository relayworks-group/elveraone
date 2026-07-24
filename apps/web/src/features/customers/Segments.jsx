import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Modal } from '@/components/ui/modal';
import { PageShell } from '@/components/ui/page-shell';
import { I } from '@/components/ui/icon';
import { cn } from '@/lib/cn';
import { fmt } from '@/lib/fmt';
import { useAuth } from '@/lib/auth';
import {
  useSegments,
  useCreateSegment,
  useUpdateSegment,
  useDeleteSegment,
  usePreviewSegment,
} from '@/lib/queries/customer';

const COLORS = [
  '#3B82F6',
  '#10B981',
  '#F59E0B',
  '#EF4444',
  '#8B5CF6',
  '#EC4899',
  '#06B6D4',
  '#84CC16',
  '#F97316',
  '#6366F1',
];

const FIELD_CHOICES = [
  {
    value: 'segment',
    label: 'Segment',
    ops: ['eq'],
    valueType: 'enum',
    enumOptions: ['retail', 'wholesale'],
  },
  {
    value: 'status',
    label: 'Status',
    ops: ['eq'],
    valueType: 'enum',
    enumOptions: ['active', 'at_risk', 'churned'],
  },
  {
    value: 'source',
    label: 'Source',
    ops: ['eq'],
    valueType: 'enum',
    enumOptions: ['website', 'referral', 'social', 'advertising', 'pos', 'import', 'other'],
  },
  { value: 'tags', label: 'Tags', ops: ['has_any', 'has_all'], valueType: 'tags' },
  { value: 'total_spent', label: 'Total spent', ops: ['gte', 'lte'], valueType: 'number' },
  { value: 'orders_count', label: 'Orders count', ops: ['gte', 'lte'], valueType: 'number' },
  {
    value: 'last_order_at',
    label: 'Last order',
    ops: ['days_since_lt', 'days_since_gt', 'never'],
    valueType: 'days',
  },
  { value: 'created_at', label: 'Joined', ops: ['days_since_lt', 'days_since_gt'], valueType: 'days' },
  { value: 'city', label: 'City', ops: ['contains'], valueType: 'text' },
];

const OP_LABELS = {
  eq: 'is',
  has_any: 'has any of',
  has_all: 'has all of',
  gte: 'is at least',
  lte: 'is at most',
  days_since_lt: 'within last (days)',
  days_since_gt: 'older than (days)',
  never: 'has never ordered',
  contains: 'contains',
};

const blankRule = { field: 'segment', op: 'eq', value: 'wholesale' };

export function Segments() {
  const { currentWorkspace } = useAuth();
  const workspaceId = currentWorkspace?.id;

  const segmentsQ = useSegments(workspaceId);
  const segments = segmentsQ.data || [];

  const [editorOpen, setEditorOpen] = useState(false);
  const [editorTarget, setEditorTarget] = useState(null);
  const deleteMut = useDeleteSegment(workspaceId);

  const onDelete = async (s) => {
    if (!window.confirm(`Delete "${s.name}"? This won’t remove the underlying customers.`)) return;
    try {
      await deleteMut.mutateAsync(s.id);
      toast.success('Segment deleted');
    } catch (err) {
      toast.error(err?.message || 'Could not delete');
    }
  };

  return (
    <PageShell
      title="Segments"
      subtitle="Group customers by criteria — segment, tags, spend, recency — and reuse for campaigns."
      actions={
        <Button
          variant="primary"
          onClick={() => {
            setEditorTarget(null);
            setEditorOpen(true);
          }}
        >
          <I.plus size={13} /> New segment
        </Button>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {segmentsQ.isLoading ? (
          <Card className="p-12 text-center text-slate-400 text-sm col-span-full">Loading…</Card>
        ) : segments.length === 0 ? (
          <Card className="p-16 text-center col-span-full">
            <I.users size={28} className="mx-auto text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-700">No segments yet</p>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              Segments are saved audiences — define criteria once and reuse for campaigns and reports.
            </p>
            <Button
              variant="primary"
              onClick={() => {
                setEditorTarget(null);
                setEditorOpen(true);
              }}
              className="mt-4"
            >
              <I.plus size={13} /> New segment
            </Button>
          </Card>
        ) : (
          segments.map((s) => (
            <SegmentCard
              key={s.id}
              segment={s}
              onEdit={() => {
                setEditorTarget(s);
                setEditorOpen(true);
              }}
              onDelete={() => onDelete(s)}
            />
          ))
        )}
      </div>

      <SegmentEditorModal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        segment={editorTarget}
        workspaceId={workspaceId}
      />
    </PageShell>
  );
}

function SegmentCard({ segment, onEdit, onDelete }) {
  const color = segment.color || COLORS[segment.name.length % COLORS.length];
  return (
    <Card className="p-4 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: color }} />
          <p className="font-semibold text-slate-900 text-sm truncate">{segment.name}</p>
        </div>
        <span
          className={cn(
            'inline-flex items-center text-[10px] font-mono uppercase px-1.5 py-0.5 rounded',
            segment.type === 'criteria' ? 'bg-sky-50 text-sky-700' : 'bg-slate-100 text-slate-600',
          )}
        >
          {segment.type === 'criteria' ? 'Live' : 'Static'}
        </span>
      </div>
      {segment.description ? (
        <p className="text-xs text-slate-500 line-clamp-2">{segment.description}</p>
      ) : null}
      <div className="flex items-center justify-between text-xs text-slate-500 mt-auto pt-2 border-t border-slate-100">
        <span>
          <strong className="text-slate-900 font-semibold tabular-nums">{segment.member_count ?? '—'}</strong>{' '}
          members
        </span>
        <div className="flex items-center gap-1">
          <button
            onClick={onEdit}
            className="w-7 h-7 rounded-md flex items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            title="Edit"
          >
            <I.edit size={13} />
          </button>
          <button
            onClick={onDelete}
            className="w-7 h-7 rounded-md flex items-center justify-center text-slate-400 hover:bg-rose-50 hover:text-rose-600"
            title="Delete"
          >
            <I.trash size={13} />
          </button>
        </div>
      </div>
    </Card>
  );
}

function SegmentEditorModal({ open, onClose, segment, workspaceId }) {
  const isEdit = !!segment;
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState(COLORS[0]);
  const [type, setType] = useState('criteria');
  const [match, setMatch] = useState('all');
  const [rules, setRules] = useState([blankRule]);

  const createMut = useCreateSegment(workspaceId);
  const updateMut = useUpdateSegment(workspaceId);
  const previewMut = usePreviewSegment(workspaceId);
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    if (!open) return;
    setName(segment?.name || '');
    setDescription(segment?.description || '');
    setColor(segment?.color || COLORS[0]);
    setType(segment?.type || 'criteria');
    setMatch(segment?.criteria?.match || 'all');
    setRules(
      Array.isArray(segment?.criteria?.rules) && segment.criteria.rules.length
        ? segment.criteria.rules
        : [blankRule],
    );
    setPreview(null);
  }, [open, segment]);

  // Debounced live preview — re-runs whenever rules change. We use a
  // small delay so the user can finish typing before we hit the API.
  useEffect(() => {
    if (!open || type !== 'criteria') return;
    if (!rules.length) return;
    const handle = setTimeout(async () => {
      try {
        const result = await previewMut.mutateAsync({ match, rules });
        setPreview(result.data);
      } catch {
        setPreview(null);
      }
    }, 350);
    return () => clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, type, match, rules]);

  const validRules = type !== 'criteria' || rules.every(isRuleValid);
  const valid = name.trim().length > 0 && validRules;

  const submit = async () => {
    if (!valid) return;
    const body = {
      name: name.trim(),
      description: description.trim() || undefined,
      color: color || undefined,
    };
    if (!isEdit) {
      body.type = type;
      if (type === 'criteria') body.criteria = { match, rules };
    } else if (segment.type === 'criteria') {
      body.criteria = { match, rules };
    }
    try {
      if (isEdit) {
        await updateMut.mutateAsync({ id: segment.id, ...body });
      } else {
        await createMut.mutateAsync(body);
      }
      toast.success(isEdit ? 'Segment updated' : 'Segment created');
      onClose();
    } catch (err) {
      toast.error(err?.message || 'Could not save');
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={isEdit ? `Edit ${segment?.name}` : 'New segment'}
      description="Live preview shows how many customers match these rules right now."
      icon={<I.users size={16} />}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={createMut.isPending || updateMut.isPending}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={submit}
            disabled={!valid || createMut.isPending || updateMut.isPending}
          >
            {createMut.isPending || updateMut.isPending ? (
              <>
                <I.loader size={13} className="animate-spin" /> Saving…
              </>
            ) : (
              <>
                <I.check size={13} /> {isEdit ? 'Save changes' : 'Create segment'}
              </>
            )}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-[1fr_120px_140px] gap-3">
          <div>
            <Label className="mb-1.5 block">
              Name <span className="text-rose-500">*</span>
            </Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="High-spend VIPs" />
          </div>
          <div>
            <Label className="mb-1.5 block">Color</Label>
            <ColorPicker value={color} onChange={setColor} />
          </div>
          <div>
            <Label className="mb-1.5 block">Type</Label>
            <NativeSelect value={type} onChange={(e) => setType(e.target.value)} disabled={isEdit}>
              <option value="criteria">Criteria (live)</option>
              <option value="static">Static (manual list)</option>
            </NativeSelect>
          </div>
        </div>
        <div>
          <Label className="mb-1.5 block">Description</Label>
          <Input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What this segment is for."
          />
        </div>

        {type === 'criteria' ? (
          <CriteriaBuilder
            match={match}
            setMatch={setMatch}
            rules={rules}
            setRules={setRules}
            preview={preview}
            previewing={previewMut.isPending}
          />
        ) : (
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
            <p className="text-xs text-slate-600 leading-relaxed">
              <strong>Static segment:</strong> members are added one-by-one from the customer list or in bulk
              via the API. The audience never drifts — useful for one-off blasts where you need a stable
              snapshot.
            </p>
          </div>
        )}
      </div>
    </Modal>
  );
}

function CriteriaBuilder({ match, setMatch, rules, setRules, preview, previewing }) {
  const updateRule = (i, patch) => {
    const next = [...rules];
    next[i] = { ...next[i], ...patch };
    setRules(next);
  };
  const removeRule = (i) => setRules(rules.filter((_, idx) => idx !== i));
  const addRule = () => setRules([...rules, { ...blankRule }]);

  return (
    <Card className="p-4">
      <div className="flex items-center justify-between mb-3">
        <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-500">Match</p>
        <NativeSelect value={match} onChange={(e) => setMatch(e.target.value)} className="w-32">
          <option value="all">ALL of these</option>
          <option value="any">ANY of these</option>
        </NativeSelect>
      </div>

      <div className="space-y-2">
        {rules.map((rule, i) => (
          <RuleRow
            key={i}
            rule={rule}
            onChange={(patch) => updateRule(i, patch)}
            onRemove={() => removeRule(i)}
            canRemove={rules.length > 1}
          />
        ))}
      </div>

      <div className="mt-3 flex items-center justify-between">
        <Button variant="outline" onClick={addRule}>
          <I.plus size={13} /> Add rule
        </Button>
        <PreviewSummary preview={preview} previewing={previewing} />
      </div>
    </Card>
  );
}

function RuleRow({ rule, onChange, onRemove, canRemove }) {
  const fieldSpec = FIELD_CHOICES.find((f) => f.value === rule.field) || FIELD_CHOICES[0];
  const ops = fieldSpec.ops;
  // When the field changes, reset op + value to sensible defaults so
  // we never carry over a bad combination (e.g. `total_spent has_any`).
  const onFieldChange = (next) => {
    const spec = FIELD_CHOICES.find((f) => f.value === next);
    const nextOp = spec.ops[0];
    const nextValue =
      spec.valueType === 'enum'
        ? spec.enumOptions[0]
        : spec.valueType === 'tags'
          ? []
          : spec.valueType === 'number' || spec.valueType === 'days'
            ? 0
            : '';
    onChange({ field: next, op: nextOp, value: nextValue });
  };

  return (
    <div className="flex items-center gap-2">
      <NativeSelect value={rule.field} onChange={(e) => onFieldChange(e.target.value)} className="w-44">
        {FIELD_CHOICES.map((f) => (
          <option key={f.value} value={f.value}>
            {f.label}
          </option>
        ))}
      </NativeSelect>
      <NativeSelect value={rule.op} onChange={(e) => onChange({ op: e.target.value })} className="w-44">
        {ops.map((op) => (
          <option key={op} value={op}>
            {OP_LABELS[op]}
          </option>
        ))}
      </NativeSelect>
      <div className="flex-1 min-w-0">
        <ValueEditor fieldSpec={fieldSpec} rule={rule} onChange={onChange} />
      </div>
      {canRemove ? (
        <button
          onClick={onRemove}
          className="w-8 h-8 rounded-md flex items-center justify-center text-slate-400 hover:bg-rose-50 hover:text-rose-600"
          title="Remove rule"
        >
          <I.x size={13} />
        </button>
      ) : (
        <div className="w-8" />
      )}
    </div>
  );
}

function ValueEditor({ fieldSpec, rule, onChange }) {
  // `never` is a parameterless op — we hide the value editor.
  if (rule.op === 'never') {
    return <span className="text-xs text-slate-500 italic">no value needed</span>;
  }
  if (fieldSpec.valueType === 'enum') {
    return (
      <NativeSelect value={rule.value} onChange={(e) => onChange({ value: e.target.value })}>
        {fieldSpec.enumOptions.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </NativeSelect>
    );
  }
  if (fieldSpec.valueType === 'number') {
    return (
      <Input
        type="number"
        value={rule.value ?? ''}
        onChange={(e) => onChange({ value: Number(e.target.value) })}
        placeholder="0"
      />
    );
  }
  if (fieldSpec.valueType === 'days') {
    return (
      <Input
        type="number"
        value={rule.value ?? ''}
        onChange={(e) => onChange({ value: Number(e.target.value) })}
        placeholder="30"
      />
    );
  }
  if (fieldSpec.valueType === 'tags') {
    return (
      <TagListInput
        value={Array.isArray(rule.value) ? rule.value : []}
        onChange={(v) => onChange({ value: v })}
      />
    );
  }
  return (
    <Input
      value={rule.value ?? ''}
      onChange={(e) => onChange({ value: e.target.value })}
      placeholder="e.g. Sydney"
    />
  );
}

function TagListInput({ value, onChange }) {
  const [draft, setDraft] = useState('');
  const add = () => {
    const t = draft.trim();
    if (!t || value.includes(t)) {
      setDraft('');
      return;
    }
    onChange([...value, t]);
    setDraft('');
  };
  return (
    <div className="flex flex-wrap gap-1.5 items-center">
      {value.map((t) => (
        <span
          key={t}
          className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-md bg-slate-100 text-slate-700"
        >
          {t}
          <button
            type="button"
            onClick={() => onChange(value.filter((x) => x !== t))}
            className="text-slate-400 hover:text-rose-600"
          >
            <I.x size={11} />
          </button>
        </span>
      ))}
      <Input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            add();
          }
        }}
        placeholder="tag, Enter"
        className="w-40"
      />
    </div>
  );
}

function PreviewSummary({ preview, previewing }) {
  if (previewing && !preview) {
    return <span className="text-xs text-slate-400">Previewing…</span>;
  }
  if (!preview) return <span className="text-xs text-slate-400">Add rules to preview.</span>;
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="font-mono tabular-nums text-slate-900 font-semibold">{fmt.num(preview.count)}</span>
      <span className="text-slate-500">match{preview.count === 1 ? '' : 'es'}</span>
      {preview.sample?.length > 0 ? (
        <span className="text-slate-400 truncate max-w-[220px]">
          •{' '}
          {preview.sample
            .slice(0, 3)
            .map((s) => s.name)
            .join(', ')}
          {preview.count > 3 ? '…' : ''}
        </span>
      ) : null}
    </div>
  );
}

function ColorPicker({ value, onChange }) {
  return (
    <div className="flex flex-wrap gap-1">
      {COLORS.map((c) => (
        <button
          key={c}
          type="button"
          onClick={() => onChange(c)}
          className={cn(
            'w-6 h-6 rounded-md border-2 transition-all',
            value === c ? 'border-slate-900 scale-110' : 'border-transparent hover:scale-105',
          )}
          style={{ backgroundColor: c }}
          title={c}
        />
      ))}
    </div>
  );
}

function isRuleValid(rule) {
  const spec = FIELD_CHOICES.find((f) => f.value === rule.field);
  if (!spec) return false;
  if (!spec.ops.includes(rule.op)) return false;
  if (rule.op === 'never') return true;
  if (spec.valueType === 'tags') return Array.isArray(rule.value) && rule.value.length > 0;
  if (spec.valueType === 'number' || spec.valueType === 'days') {
    return Number.isFinite(Number(rule.value)) && Number(rule.value) >= 0;
  }
  return rule.value !== '' && rule.value != null;
}

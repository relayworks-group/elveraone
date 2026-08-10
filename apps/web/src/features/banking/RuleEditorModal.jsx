import { useEffect, useMemo, useState } from 'react';
import { ruleMatches } from '@elvera/shared';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { I } from '@/components/ui/icon';
import { DIRECTION_LABELS } from './constants';

const EMPTY = {
  name: '',
  priority: 100,
  is_active: true,
  bank_account_id: '',
  match_description_contains: '',
  match_direction: 'any',
  match_amount_min: '',
  match_amount_max: '',
  action_account_id: '',
  gst_treatment: 'inclusive',
  auto_apply: false,
};

function defaultsFrom(rule) {
  if (!rule) return EMPTY;
  return {
    name: rule.name || '',
    priority: rule.priority ?? 100,
    is_active: rule.is_active !== false,
    bank_account_id: rule.bank_account_id || '',
    match_description_contains: rule.match_description_contains || '',
    match_direction: rule.match_direction || 'any',
    match_amount_min: rule.match_amount_min ?? '',
    match_amount_max: rule.match_amount_max ?? '',
    action_account_id: rule.action_account_id || '',
    gst_treatment: rule.gst_treatment || 'inclusive',
    auto_apply: !!rule.auto_apply,
  };
}

// Blank inputs must round-trip as "no constraint", not as an empty string.
function toPayload(form) {
  const num = (v) => (v === '' || v === null ? null : Number(v));
  return {
    name: form.name.trim(),
    priority: Number(form.priority) || 100,
    is_active: !!form.is_active,
    bank_account_id: form.bank_account_id || null,
    match_description_contains: form.match_description_contains.trim() || null,
    match_direction: form.match_direction,
    match_amount_min: num(form.match_amount_min),
    match_amount_max: num(form.match_amount_max),
    action_account_id: form.action_account_id,
    gst_treatment: form.gst_treatment,
    auto_apply: !!form.auto_apply,
  };
}

export function RuleEditorModal({
  open,
  onClose,
  onSubmit,
  initial,
  accounts,
  bankAccounts,
  sampleTransactions,
  busy,
}) {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (open) {
      setForm(defaultsFrom(initial));
      setError(null);
    }
  }, [open, initial]);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  /**
   * Live preview, run through the SAME `ruleMatches` the server evaluates —
   * that shared import is what stops the preview and the engine drifting.
   *
   * Labelled as a preview because it only sees the loaded page, not the whole
   * feed; it must never read as authoritative.
   */
  const preview = useMemo(() => {
    const candidate = toPayload(form);
    const hasCondition =
      candidate.match_description_contains ||
      candidate.match_direction !== 'any' ||
      candidate.match_amount_min != null ||
      candidate.match_amount_max != null;
    if (!hasCondition) return null;
    const hits = (sampleTransactions || []).filter((t) => ruleMatches(t, candidate));
    return { hits, total: sampleTransactions?.length || 0 };
  }, [form, sampleTransactions]);

  function submit() {
    const payload = toPayload(form);
    if (!payload.name) return setError('Give the rule a name.');
    if (!payload.action_account_id) return setError('Choose the account to code matches to.');
    if (!preview) {
      return setError('Add at least one condition — otherwise the rule matches every transaction.');
    }
    if (
      payload.match_amount_min != null &&
      payload.match_amount_max != null &&
      payload.match_amount_min > payload.match_amount_max
    ) {
      return setError('The minimum amount must not be above the maximum.');
    }
    setError(null);
    return onSubmit(payload);
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={initial ? 'Edit rule' : 'New reconciliation rule'}
      description="Rules run in priority order, lowest number first. The first rule that matches wins."
      icon={<I.filter size={16} />}
      footer={
        <>
          <Button size="sm" variant="outline" type="button" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button size="sm" type="button" onClick={submit} disabled={busy}>
            {busy ? 'Saving…' : initial ? 'Save rule' : 'Create rule'}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_120px]">
          <div>
            <Label htmlFor="rule-name">Rule name</Label>
            <Input
              id="rule-name"
              value={form.name}
              onChange={(e) => set({ name: e.target.value })}
              placeholder="Stripe payouts"
            />
          </div>
          <div>
            <Label htmlFor="rule-priority">Priority</Label>
            <Input
              id="rule-priority"
              type="number"
              value={form.priority}
              onChange={(e) => set({ priority: e.target.value })}
            />
          </div>
        </div>

        <section className="rounded-lg border border-slate-200 p-3">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-400">When</p>
          <div className="space-y-3">
            <div>
              <Label htmlFor="rule-desc">Description contains</Label>
              <Input
                id="rule-desc"
                value={form.match_description_contains}
                onChange={(e) => set({ match_description_contains: e.target.value })}
                placeholder="STRIPE"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <Label htmlFor="rule-direction">Direction</Label>
                <NativeSelect
                  id="rule-direction"
                  value={form.match_direction}
                  onChange={(e) => set({ match_direction: e.target.value })}
                >
                  {Object.entries(DIRECTION_LABELS).map(([v, label]) => (
                    <option key={v} value={v}>
                      {label}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div>
                <Label htmlFor="rule-min">Amount from</Label>
                <Input
                  id="rule-min"
                  type="number"
                  step="0.01"
                  value={form.match_amount_min}
                  onChange={(e) => set({ match_amount_min: e.target.value })}
                  placeholder="Any"
                />
              </div>
              <div>
                <Label htmlFor="rule-max">Amount to</Label>
                <Input
                  id="rule-max"
                  type="number"
                  step="0.01"
                  value={form.match_amount_max}
                  onChange={(e) => set({ match_amount_max: e.target.value })}
                  placeholder="Any"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="rule-feed">Bank account</Label>
              <NativeSelect
                id="rule-feed"
                value={form.bank_account_id}
                onChange={(e) => set({ bank_account_id: e.target.value })}
              >
                <option value="">All bank accounts</option>
                {bankAccounts.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
          </div>
        </section>

        <section className="rounded-lg border border-slate-200 p-3">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-400">Then</p>
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="rule-account">Code to account</Label>
                <NativeSelect
                  id="rule-account"
                  value={form.action_account_id}
                  onChange={(e) => set({ action_account_id: e.target.value })}
                >
                  <option value="">Choose an account…</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.code} · {a.name}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div>
                <Label htmlFor="rule-gst">GST</Label>
                <NativeSelect
                  id="rule-gst"
                  value={form.gst_treatment}
                  onChange={(e) => set({ gst_treatment: e.target.value })}
                >
                  <option value="inclusive">Amount includes GST</option>
                  <option value="free">No GST</option>
                </NativeSelect>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2.5">
              <div className="pr-4">
                <p className="text-sm font-medium text-slate-800">Reconcile automatically</p>
                <p className="text-xs text-slate-500">
                  Post the journal without review as soon as a matching transaction is imported. Leave this
                  off to get a suggestion you confirm yourself.
                </p>
              </div>
              <Switch checked={form.auto_apply} onCheckedChange={(v) => set({ auto_apply: v })} />
            </div>
          </div>
        </section>

        {preview && (
          <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-3">
            <p className="flex items-center gap-1.5 text-xs font-medium text-blue-800">
              <I.sparkles size={12} />
              Preview — matches {preview.hits.length} of your {preview.total} most recent unreconciled
              transactions
            </p>
            {preview.hits.length > 0 && (
              <ul className="mt-1.5 space-y-0.5">
                {preview.hits.slice(0, 3).map((t) => (
                  <li key={t.id} className="truncate text-xs text-blue-900/80">
                    {t.description || '—'}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {error && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
            <Badge tone="red" size="xs" className="mr-1.5">
              Fix
            </Badge>
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}

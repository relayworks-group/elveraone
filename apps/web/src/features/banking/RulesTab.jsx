import { useState } from 'react';
import { toast } from 'sonner';
import { explainError } from '@/lib/explain-error';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { ConfirmModal } from '@/components/ui/confirm-modal';
import { I } from '@/components/ui/icon';
import {
  useReconciliationRules,
  useCreateReconciliationRule,
  useUpdateReconciliationRule,
  useDeleteReconciliationRule,
} from '@/lib/queries/reconciliation';
import { RuleEditorModal } from './RuleEditorModal';
import { ApplyRulesButton } from './ApplyRulesButton';
import { DIRECTION_LABELS, STARTER_RULES } from './constants';

function conditionSummary(rule) {
  const parts = [];
  if (rule.match_description_contains) parts.push(`“${rule.match_description_contains}”`);
  if (rule.match_direction && rule.match_direction !== 'any') {
    parts.push(DIRECTION_LABELS[rule.match_direction]);
  }
  if (rule.match_amount != null) parts.push(`exactly ${rule.match_amount}`);
  else if (rule.match_amount_min != null || rule.match_amount_max != null) {
    parts.push(`${rule.match_amount_min ?? '0'}–${rule.match_amount_max ?? '∞'}`);
  }
  return parts.join(' · ') || 'Any transaction';
}

export function RulesTab({ workspaceId, accounts, bankAccounts, sampleTransactions, onGoToReconcile }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const rulesQ = useReconciliationRules(workspaceId);
  const rules = rulesQ.data || [];
  const createMut = useCreateReconciliationRule(workspaceId);
  const updateMut = useUpdateReconciliationRule(workspaceId);
  const deleteMut = useDeleteReconciliationRule(workspaceId);

  async function save(payload) {
    try {
      if (editing) await updateMut.mutateAsync({ id: editing.id, ...payload });
      else await createMut.mutateAsync(payload);
      setModalOpen(false);
      setEditing(null);
      toast.success(editing ? 'Rule updated' : 'Rule created');
    } catch (err) {
      toast.error(explainError(err, "Couldn't save that rule."));
    }
  }

  async function toggleActive(rule, isActive) {
    try {
      await updateMut.mutateAsync({ id: rule.id, is_active: isActive });
    } catch (err) {
      toast.error(explainError(err, "Couldn't update that rule."));
    }
  }

  /**
   * Reorder by swapping two neighbours' priorities — exactly two PATCHes,
   * trivially reversible. Drag-and-drop across N positions would be N writes
   * with no ordered-bulk endpoint and no clean rollback on a partial failure.
   */
  async function move(index, delta) {
    const a = rules[index];
    const b = rules[index + delta];
    if (!a || !b) return;
    try {
      await updateMut.mutateAsync({ id: a.id, priority: b.priority });
      await updateMut.mutateAsync({ id: b.id, priority: a.priority });
    } catch (err) {
      toast.error(explainError(err, "Couldn't reorder those rules."));
    }
  }

  async function remove() {
    const target = confirmDelete;
    setConfirmDelete(null);
    try {
      await deleteMut.mutateAsync(target.id);
      toast.success('Rule deleted');
    } catch (err) {
      toast.error(explainError(err, "Couldn't delete that rule."));
    }
  }

  function openStarter(starter) {
    const account = accounts.find((a) => a.system_key === starter.accountKey) || accounts[0];
    setEditing(null);
    setModalOpen(true);
    // Seed through `editing` so the modal's defaultsFrom picks it up.
    setEditing({
      ...starter,
      id: undefined,
      action_account_id: account?.id || '',
      priority: 100,
      is_active: true,
      auto_apply: false,
    });
  }

  return (
    <div className="space-y-3">
      <Card className="flex flex-wrap items-center justify-between gap-3 p-3">
        <p className="text-sm text-slate-500">
          Rules run in priority order, lowest number first. The first rule that matches a transaction wins.
        </p>
        <div className="flex items-center gap-2">
          <ApplyRulesButton workspaceId={workspaceId} onReview={onGoToReconcile} />
          <Button
            size="sm"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
          >
            <I.plus size={14} className="mr-1.5" /> New rule
          </Button>
        </div>
      </Card>

      {rules.length === 0 ? (
        <Card className="p-8 text-center">
          <div className="mx-auto mb-3 grid h-11 w-11 place-items-center rounded-xl bg-slate-100 text-slate-500">
            <I.filter size={20} />
          </div>
          <p className="text-sm font-semibold text-slate-900">No rules yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            Rules code recurring transactions for you — bank fees, payouts, subscriptions. Start from one of
            these, or build your own.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {STARTER_RULES.map((s) => (
              <Button key={s.name} size="sm" variant="outline" onClick={() => openStarter(s)}>
                {s.name}
              </Button>
            ))}
          </div>
        </Card>
      ) : (
        <Card className="p-0 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/60">
              <tr className="text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="w-20 px-4 py-2">Order</th>
                <th className="px-4 py-2">Rule</th>
                <th className="px-4 py-2">Codes to</th>
                <th className="px-4 py-2">Feed</th>
                <th className="px-4 py-2">Mode</th>
                <th className="w-16 px-4 py-2">Active</th>
                <th className="w-20 px-4 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rules.map((rule, i) => (
                <tr key={rule.id} className="group hover:bg-slate-50/60">
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-1">
                      <span className="font-mono text-xs tabular-nums text-slate-400">{rule.priority}</span>
                      <div className="flex flex-col opacity-0 transition-opacity group-hover:opacity-100">
                        <button
                          type="button"
                          title="Move up"
                          disabled={i === 0}
                          onClick={() => move(i, -1)}
                          className="text-slate-400 hover:text-slate-800 disabled:opacity-30"
                        >
                          <I.chevUp size={12} />
                        </button>
                        <button
                          type="button"
                          title="Move down"
                          disabled={i === rules.length - 1}
                          onClick={() => move(i, 1)}
                          className="text-slate-400 hover:text-slate-800 disabled:opacity-30"
                        >
                          <I.chevDown size={12} />
                        </button>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-2.5">
                    <p className="font-medium text-slate-800">{rule.name}</p>
                    <p className="text-xs text-slate-400">{conditionSummary(rule)}</p>
                  </td>
                  <td className="px-4 py-2.5">
                    {rule.action_account && (
                      <Badge tone="slate" size="xs">
                        {rule.action_account.code} · {rule.action_account.name}
                      </Badge>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-500">
                    {rule.bank_account?.name || 'All feeds'}
                  </td>
                  <td className="px-4 py-2.5">
                    <Badge tone={rule.auto_apply ? 'green' : 'slate'} size="xs">
                      {rule.auto_apply ? 'Auto' : 'Suggest'}
                    </Badge>
                  </td>
                  <td className="px-4 py-2.5">
                    <Switch checked={rule.is_active} onCheckedChange={(v) => toggleActive(rule, v)} />
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center justify-end gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                      <button
                        type="button"
                        title="Edit"
                        onClick={() => {
                          setEditing(rule);
                          setModalOpen(true);
                        }}
                        className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      >
                        <I.edit size={14} />
                      </button>
                      <button
                        type="button"
                        title="Delete"
                        onClick={() => setConfirmDelete(rule)}
                        className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <I.trash size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <RuleEditorModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        onSubmit={save}
        initial={editing}
        accounts={accounts}
        bankAccounts={bankAccounts}
        sampleTransactions={sampleTransactions}
        busy={createMut.isPending || updateMut.isPending}
      />

      <ConfirmModal
        open={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        onConfirm={remove}
        tone="red"
        title={`Delete “${confirmDelete?.name}”?`}
        description="Transactions this rule already reconciled keep their journals — only future matching stops."
        confirmLabel="Delete rule"
        busy={deleteMut.isPending}
      />
    </div>
  );
}

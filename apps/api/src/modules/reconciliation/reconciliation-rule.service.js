import { NotFoundError, ValidationError } from '../../lib/errors.js';
import { db } from '../../db/models/index.js';
import { ensureDefaultChart } from '../accounting/chart.js';
import { reconciliationRuleRepository } from './reconciliation-rule.repository.js';

const { Account, BankAccount } = db;

function blankToNull(v) {
  if (v === undefined) return undefined;
  if (v === '' || v === null) return null;
  return v;
}

function project(row) {
  if (!row) return null;
  const r = row.toJSON ? row.toJSON() : row;
  return {
    id: r.id,
    name: r.name,
    priority: r.priority,
    is_active: !!r.is_active,
    bank_account_id: r.bank_account_id,
    bank_account: r.bankAccount ? { id: r.bankAccount.id, name: r.bankAccount.name } : null,
    match_description_contains: r.match_description_contains,
    match_direction: r.match_direction,
    match_amount: r.match_amount == null ? null : Number(r.match_amount),
    match_amount_min: r.match_amount_min == null ? null : Number(r.match_amount_min),
    match_amount_max: r.match_amount_max == null ? null : Number(r.match_amount_max),
    action_account_id: r.action_account_id,
    action_account: r.actionAccount
      ? {
          id: r.actionAccount.id,
          code: r.actionAccount.code,
          name: r.actionAccount.name,
          type: r.actionAccount.type,
        }
      : null,
    gst_treatment: r.gst_treatment,
    auto_apply: !!r.auto_apply,
    created_at: r.created_at ?? r.createdAt,
    updated_at: r.updated_at ?? r.updatedAt,
  };
}

async function assertReferences(workspaceId, { actionAccountId, bankAccountId }) {
  if (actionAccountId) {
    const account = await Account.findOne({
      where: { id: actionAccountId, workspace_id: workspaceId },
    });
    if (!account) {
      throw new ValidationError('action_account_id is not an account in this workspace');
    }
    if (!account.is_active) {
      // An auto-apply rule pointing at a dead account fails inside the worker,
      // where nobody sees it. Refuse at configuration time instead.
      throw new ValidationError(`Account "${account.name}" is not active`);
    }
  }
  if (bankAccountId) {
    const feed = await BankAccount.findOne({
      where: { id: bankAccountId, workspace_id: workspaceId },
    });
    if (!feed) throw new ValidationError('bank_account_id is not a bank account in this workspace');
  }
}

// The create schema rejects a rule with no conditions; a PATCH is partial, so
// the merged row has to be re-checked or a rule could be emptied one field at a
// time into something that matches every transaction.
function assertHasMatcher(merged) {
  const hasMatcher =
    !!merged.match_description_contains ||
    (merged.match_direction && merged.match_direction !== 'any') ||
    merged.match_amount != null ||
    merged.match_amount_min != null ||
    merged.match_amount_max != null;
  if (!hasMatcher) {
    throw new ValidationError(
      'A rule needs at least one condition — it would otherwise match every transaction',
    );
  }
}

export const reconciliationRuleService = {
  async list(workspaceId, query) {
    const rows = await reconciliationRuleRepository.list(workspaceId, query);
    return { data: rows.map(project) };
  },

  async getById(workspaceId, id) {
    const row = await reconciliationRuleRepository.findById(id, workspaceId);
    if (!row) throw new NotFoundError('Reconciliation rule');
    return project(row);
  },

  async create(workspaceId, data) {
    await ensureDefaultChart(workspaceId);
    await assertReferences(workspaceId, {
      actionAccountId: data.action_account_id,
      bankAccountId: data.bank_account_id,
    });

    const created = await reconciliationRuleRepository.create({
      workspace_id: workspaceId,
      name: String(data.name).trim(),
      priority: data.priority ?? 100,
      is_active: data.is_active ?? true,
      bank_account_id: blankToNull(data.bank_account_id) ?? null,
      match_description_contains: blankToNull(data.match_description_contains) ?? null,
      match_direction: data.match_direction || 'any',
      match_amount: data.match_amount ?? null,
      match_amount_min: data.match_amount_min ?? null,
      match_amount_max: data.match_amount_max ?? null,
      action_account_id: data.action_account_id,
      gst_treatment: data.gst_treatment || 'inclusive',
      auto_apply: data.auto_apply ?? false,
    });
    return this.getById(workspaceId, created.id);
  },

  async update(workspaceId, id, data) {
    const existing = await reconciliationRuleRepository.findById(id, workspaceId);
    if (!existing) throw new NotFoundError('Reconciliation rule');

    await assertReferences(workspaceId, {
      actionAccountId: data.action_account_id,
      bankAccountId: data.bank_account_id,
    });

    const next = {};
    if (data.name !== undefined) next.name = String(data.name).trim();
    if (data.priority !== undefined) next.priority = data.priority;
    if (data.is_active !== undefined) next.is_active = !!data.is_active;
    if (data.bank_account_id !== undefined) next.bank_account_id = blankToNull(data.bank_account_id);
    if (data.match_description_contains !== undefined) {
      next.match_description_contains = blankToNull(data.match_description_contains);
    }
    if (data.match_direction !== undefined) next.match_direction = data.match_direction;
    if (data.match_amount !== undefined) next.match_amount = data.match_amount;
    if (data.match_amount_min !== undefined) next.match_amount_min = data.match_amount_min;
    if (data.match_amount_max !== undefined) next.match_amount_max = data.match_amount_max;
    if (data.action_account_id !== undefined) next.action_account_id = data.action_account_id;
    if (data.gst_treatment !== undefined) next.gst_treatment = data.gst_treatment;
    if (data.auto_apply !== undefined) next.auto_apply = !!data.auto_apply;

    assertHasMatcher({ ...existing.toJSON(), ...next });

    await reconciliationRuleRepository.update(id, workspaceId, next);
    return this.getById(workspaceId, id);
  },

  async remove(workspaceId, id) {
    const existing = await reconciliationRuleRepository.findById(id, workspaceId);
    if (!existing) throw new NotFoundError('Reconciliation rule');
    await reconciliationRuleRepository.softDelete(id, workspaceId);
    return { id, deleted: true };
  },
};

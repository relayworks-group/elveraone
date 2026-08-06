import { NotFoundError, ValidationError } from '../../lib/errors.js';
import { importedTransactionRepository } from './imported-transaction.repository.js';

export function projectTransaction(row) {
  if (!row) return null;
  const r = row.toJSON ? row.toJSON() : row;
  return {
    id: r.id,
    workspace_id: r.workspace_id,
    bank_account_id: r.bank_account_id,
    bank_account: r.bankAccount
      ? {
          id: r.bankAccount.id,
          name: r.bankAccount.name,
          institution: r.bankAccount.institution,
          currency: r.bankAccount.currency,
        }
      : null,
    date: r.date,
    description: r.description,
    merchant_name: r.merchant_name,
    // Signed: positive is money in. The UI renders the sign explicitly.
    amount: Number(r.amount),
    balance: r.balance == null ? null : Number(r.balance),
    status: r.status,
    suggested_account_id: r.suggested_account_id,
    suggested_account: r.suggestedAccount
      ? {
          id: r.suggestedAccount.id,
          code: r.suggestedAccount.code,
          name: r.suggestedAccount.name,
          type: r.suggestedAccount.type,
        }
      : null,
    suggested_rule: r.suggestedRule ? { id: r.suggestedRule.id, name: r.suggestedRule.name } : null,
    matched_reference_type: r.matched_reference_type,
    matched_reference_id: r.matched_reference_id,
    matched_journal_id: r.matched_journal_id,
    matched_at: r.matched_at ?? null,
    created_at: r.created_at ?? r.createdAt,
    // Deliberately absent: `external_id` and `raw`. They are provider
    // bookkeeping, and `raw` can carry incidental PII from the bank.
  };
}

export const importedTransactionService = {
  async list(workspaceId, query) {
    const { rows, nextCursor } = await importedTransactionRepository.list(workspaceId, query);
    return { data: rows.map(projectTransaction), next_cursor: nextCursor };
  },

  async getById(workspaceId, id) {
    const row = await importedTransactionRepository.findById(id, workspaceId);
    if (!row) throw new NotFoundError('Imported transaction');
    return projectTransaction(row);
  },

  /**
   * Park a line the merchant does not want to reconcile (an internal transfer,
   * a duplicate from the bank). Only an unmatched line can be ignored —
   * ignoring a matched one would orphan its journal.
   */
  async ignore(workspaceId, id) {
    const row = await importedTransactionRepository.findById(id, workspaceId);
    if (!row) throw new NotFoundError('Imported transaction');
    if (row.status === 'matched') {
      throw new ValidationError('Cannot ignore a reconciled transaction — unmatch it first');
    }
    if (row.status !== 'ignored') {
      await importedTransactionRepository.setStatus(id, workspaceId, 'unmatched', 'ignored');
    }
    return this.getById(workspaceId, id);
  },

  async unignore(workspaceId, id) {
    const row = await importedTransactionRepository.findById(id, workspaceId);
    if (!row) throw new NotFoundError('Imported transaction');
    if (row.status === 'matched') {
      throw new ValidationError('This transaction is already reconciled');
    }
    if (row.status !== 'unmatched') {
      await importedTransactionRepository.setStatus(id, workspaceId, 'ignored', 'unmatched');
    }
    return this.getById(workspaceId, id);
  },

  /**
   * Bulk ignore. A single UPDATE guarded on status='unmatched', so already
   * matched or already ignored ids are skipped rather than erroring — the UI
   * selects from a list that may have moved on since it was rendered.
   */
  async bulkIgnore(workspaceId, ids) {
    const ignored = await importedTransactionRepository.setStatus(ids, workspaceId, 'unmatched', 'ignored');
    return { ignored, skipped: ids.length - ignored };
  },
};

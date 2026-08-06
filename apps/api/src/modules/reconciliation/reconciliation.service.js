import { evaluateRules } from '@elvera/shared';
import { ConflictError, NotFoundError, ValidationError } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';
import { sequelize } from '../../db/connection.js';
import { db } from '../../db/models/index.js';
import { projectTransaction } from '../imported-transaction/imported-transaction.service.js';
import { referenceResolvers, findReversibleJournal } from './reference-resolvers.js';
import { reconciliationRuleRepository } from './reconciliation-rule.repository.js';

const { ImportedTransaction, BankAccount, Journal, JournalEntry } = db;

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

async function reload(workspaceId, id) {
  const { importedTransactionRepository } =
    await import('../imported-transaction/imported-transaction.repository.js');
  return projectTransaction(await importedTransactionRepository.findById(id, workspaceId));
}

export const reconciliationService = {
  /**
   * Reconcile one imported transaction against an account, invoice or expense
   * (Jira 6.8).
   *
   * Idempotency has two layers. The row lock plus the status re-check is the
   * primary one — the sync worker's auto-apply and a merchant clicking Match can
   * reach the same row at the same moment. writeJournal's unique index on
   * (workspace, source_type, source_id) is the backstop.
   */
  async match({
    workspaceId,
    imported_transaction_id: importedTransactionId,
    reference_type: referenceType,
    reference_id: referenceId,
    gst_treatment: gstTreatment = 'inclusive',
    userId = null,
  }) {
    const resolver = referenceResolvers[referenceType];
    if (!resolver) throw new ValidationError('Unsupported reference_type');

    await sequelize.transaction(async (transaction) => {
      const txn = await ImportedTransaction.findOne({
        where: { id: importedTransactionId, workspace_id: workspaceId },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!txn) throw new NotFoundError('Imported transaction');
      if (txn.status !== 'unmatched') {
        throw new ConflictError('This transaction is already reconciled or ignored');
      }

      // mysql2 hands DECIMAL back as a string.
      const amount = round2(Number(txn.amount));
      if (amount === 0) {
        // writeJournal would reject a zero-total journal with a bare Error (a
        // 500). Catch it here so the merchant gets a real message.
        throw new ValidationError('Cannot reconcile a zero-amount transaction');
      }

      const bank = await BankAccount.findOne({
        where: { id: txn.bank_account_id, workspace_id: workspaceId },
        transaction,
      });
      if (!bank) throw new NotFoundError('Bank account');

      const { journalId, matchedReferenceId } = await resolver({
        workspaceId,
        txn,
        bank,
        amount,
        referenceId,
        gstTreatment,
        userId,
        transaction,
      });

      await txn.update(
        {
          status: 'matched',
          matched_reference_type: referenceType,
          matched_reference_id: matchedReferenceId,
          matched_journal_id: journalId,
          matched_at: new Date(),
          matched_by_user_id: userId,
          // The suggestion has served its purpose.
          suggested_account_id: null,
          suggested_rule_id: null,
        },
        { transaction },
      );
    });

    return reload(workspaceId, importedTransactionId);
  },

  /**
   * Undo a match (Jira 6.8, follow-on).
   *
   * Scoped deliberately: only matches whose journal this module wrote can be
   * reversed. An invoice match created an InvoicePayment and moved the invoice's
   * status, and unwinding that properly is invoice-domain work — refusing is
   * honest, half-reversing it would corrupt AR.
   */
  async unmatch({ workspaceId, imported_transaction_id: importedTransactionId }) {
    await sequelize.transaction(async (transaction) => {
      const txn = await ImportedTransaction.findOne({
        where: { id: importedTransactionId, workspace_id: workspaceId },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!txn) throw new NotFoundError('Imported transaction');
      if (txn.status !== 'matched') {
        throw new ConflictError('This transaction is not reconciled');
      }

      const { reversible, journal } = await findReversibleJournal(workspaceId, txn, transaction);
      if (!reversible) {
        throw new ValidationError(
          'This transaction was matched to an invoice — reverse the invoice payment instead, then unmatch.',
        );
      }

      if (journal) {
        await JournalEntry.destroy({ where: { journal_id: journal.id }, transaction });
        await Journal.destroy({ where: { id: journal.id }, transaction });
      }

      await txn.update(
        {
          status: 'unmatched',
          matched_reference_type: null,
          matched_reference_id: null,
          matched_journal_id: null,
          matched_at: null,
          matched_by_user_id: null,
        },
        { transaction },
      );
    });

    return reload(workspaceId, importedTransactionId);
  },

  /**
   * Run the active rules over a set of transactions (Jira 6.9).
   *
   * Called by the sync worker with the ids it just imported, and by
   * POST /reconciliation-rules/apply with every unmatched row.
   *
   * Each match opens its OWN transaction rather than wrapping the batch: a
   * 90-day initial import is thousands of rows, and one long transaction would
   * hold row locks for minutes and block the reconcile screen. A per-row failure
   * is logged and skipped for the same reason — one rule pointing at a
   * deactivated account must not abort the other 499 rows.
   */
  async applyRulesTo(workspaceId, importedTransactionIds = null) {
    const rules = await reconciliationRuleRepository.listActive(workspaceId);
    if (!rules.length) return { auto_matched: 0, suggested: 0 };

    const where = { workspace_id: workspaceId, status: 'unmatched' };
    if (importedTransactionIds) {
      if (!importedTransactionIds.length) return { auto_matched: 0, suggested: 0 };
      where.id = importedTransactionIds;
    }
    const transactions = await ImportedTransaction.findAll({ where });

    let autoMatched = 0;
    let suggested = 0;

    for (const txn of transactions) {
      const rule = evaluateRules(txn, rules);
      if (!rule) continue;

      if (rule.auto_apply) {
        try {
          await this.match({
            workspaceId,
            imported_transaction_id: txn.id,
            reference_type: 'account',
            reference_id: rule.action_account_id,
            gst_treatment: rule.gst_treatment,
            // Posted unattended, so there is no user to attribute it to. The
            // journal's posted_by_user_id stays null, as with webhook postings.
            userId: null,
          });
          autoMatched += 1;
        } catch (err) {
          logger.warn(
            { err: err.message, txnId: txn.id, ruleId: rule.id, workspaceId },
            'Auto-apply rule failed (non-fatal)',
          );
        }
      } else {
        await txn.update({ suggested_account_id: rule.action_account_id, suggested_rule_id: rule.id });
        suggested += 1;
      }
    }

    return { auto_matched: autoMatched, suggested };
  },
};

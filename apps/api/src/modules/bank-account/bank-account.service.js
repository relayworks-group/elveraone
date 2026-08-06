import { NotFoundError, ValidationError } from '../../lib/errors.js';
import { sequelize } from '../../db/connection.js';
import { db } from '../../db/models/index.js';
import { ensureDefaultChart } from '../accounting/chart.js';
import { bankAccountRepository } from './bank-account.repository.js';

const { Account, ImportedTransaction } = db;

function blankToNull(v) {
  if (v === undefined) return undefined;
  if (v === '' || v === null) return null;
  return v;
}

export function projectBankAccount(row) {
  if (!row) return null;
  const r = row.toJSON ? row.toJSON() : row;
  return {
    id: r.id,
    workspace_id: r.workspace_id,
    name: r.name,
    institution: r.institution,
    masked_number: r.masked_number,
    currency: r.currency,
    // null provider is surfaced as 'manual' so the UI has one vocabulary.
    provider: r.provider || 'manual',
    provider_account_id: r.provider_account_id,
    connection_id: r.connection_id,
    chart_account_id: r.chart_account_id,
    chart_account: r.chartAccount
      ? {
          id: r.chartAccount.id,
          code: r.chartAccount.code,
          name: r.chartAccount.name,
          type: r.chartAccount.type,
        }
      : null,
    current_balance: r.current_balance == null ? null : Number(r.current_balance),
    last_synced_at: r.last_synced_at ?? r.lastSyncedAt ?? null,
    is_active: !!r.is_active,
    created_at: r.created_at ?? r.createdAt,
    updated_at: r.updated_at ?? r.updatedAt,
  };
}

/**
 * The chart account a feed posts into must be an active, in-workspace ASSET.
 *
 * The asset check is not cosmetic: matching a bank line to an invoice runs
 * through postInvoicePayment, which hard-requires `bank.type === 'asset'`.
 * Catching it here turns a 500 at match time into a 422 at configuration time.
 */
async function assertUsableChartAccount(workspaceId, chartAccountId, opts = {}) {
  const account = await Account.findOne({
    where: { workspace_id: workspaceId, id: chartAccountId },
    ...opts,
  });
  if (!account) {
    throw new ValidationError('chart_account_id is not an account in this workspace');
  }
  if (account.type !== 'asset') {
    throw new ValidationError(
      `chart_account_id must be an asset account — "${account.name}" is ${account.type}`,
    );
  }
  if (!account.is_active) {
    throw new ValidationError(`chart_account_id "${account.name}" is not active`);
  }
  return account;
}

export const bankAccountService = {
  async list(workspaceId, query) {
    const { rows, nextCursor } = await bankAccountRepository.list(workspaceId, query);
    return { data: rows.map(projectBankAccount), next_cursor: nextCursor };
  },

  async getById(workspaceId, id) {
    const row = await bankAccountRepository.findById(id, workspaceId);
    if (!row) throw new NotFoundError('Bank account');
    return projectBankAccount(row);
  },

  async create(workspaceId, data) {
    // A brand-new workspace may not have a chart yet — the seeder is lazy, so
    // touch it before validating the reference the client just sent.
    await ensureDefaultChart(workspaceId);
    await assertUsableChartAccount(workspaceId, data.chart_account_id);

    const created = await bankAccountRepository.create({
      workspace_id: workspaceId,
      chart_account_id: data.chart_account_id,
      name: String(data.name).trim(),
      institution: blankToNull(data.institution) ?? null,
      masked_number: blankToNull(data.masked_number) ?? null,
      currency: (data.currency || 'AUD').toUpperCase(),
      // Client-created accounts are always manual; the connect flow owns the
      // provider columns.
      provider: null,
      provider_account_id: null,
      connection_id: null,
      is_active: data.is_active ?? true,
    });
    return this.getById(workspaceId, created.id);
  },

  async update(workspaceId, id, data) {
    const existing = await bankAccountRepository.findById(id, workspaceId);
    if (!existing) throw new NotFoundError('Bank account');

    const next = {};
    if (data.name !== undefined) next.name = String(data.name).trim();
    if (data.institution !== undefined) next.institution = blankToNull(data.institution);
    if (data.masked_number !== undefined) next.masked_number = blankToNull(data.masked_number);
    if (data.currency !== undefined) next.currency = String(data.currency).toUpperCase();
    if (data.is_active !== undefined) next.is_active = !!data.is_active;

    if (data.chart_account_id !== undefined && data.chart_account_id !== existing.chart_account_id) {
      await assertUsableChartAccount(workspaceId, data.chart_account_id);
      // Re-pointing a feed does NOT restate journals already posted against the
      // old account — those postings were correct when made. Only future
      // matches follow the new account.
      next.chart_account_id = data.chart_account_id;
    }

    await bankAccountRepository.update(id, workspaceId, next);
    return this.getById(workspaceId, id);
  },

  /**
   * Map provider accounts into bank_accounts. Idempotent on
   * (workspace_id, provider, provider_account_id) — connect-finalise may run
   * more than once, and the sync worker re-runs it on every pass to pick up
   * balance changes.
   *
   * Reconnect trap: bank_accounts is paranoid, and the unique index still sees
   * soft-deleted rows. A merchant who disconnected and came back would hit a
   * duplicate-key error, so a soft-deleted match is restored rather than
   * re-inserted. (Adding deleted_at to the index does not work — MySQL exempts
   * NULL columns from UNIQUE, which would stop it constraining live rows.)
   *
   * New feeds land on `cash_at_bank` by default; the merchant can re-point them
   * afterwards. We never silently invent chart accounts.
   */
  async upsertFromProvider(workspaceId, { provider, connectionId, accounts }) {
    const chart = await ensureDefaultChart(workspaceId);
    const defaultChartAccountId = chart.get('cash_at_bank')?.id;

    const results = [];
    for (const account of accounts) {
      if (!account.provider_account_id) continue;

      const existing = await bankAccountRepository.findByProviderAccount(
        workspaceId,
        provider,
        account.provider_account_id,
      );

      const fields = {
        name: account.name || 'Bank account',
        institution: account.institution ?? null,
        masked_number: account.masked_number ?? null,
        currency: (account.currency || 'AUD').toUpperCase(),
        current_balance: account.current_balance ?? null,
        connection_id: connectionId ?? null,
      };

      if (existing) {
        // Do NOT overwrite chart_account_id — the merchant may have re-pointed
        // this feed deliberately, and a sync must not undo that.
        if (existing.deletedAt || existing.deleted_at) await existing.restore();
        await existing.update({ ...fields, is_active: true });
        results.push(existing);
        continue;
      }

      results.push(
        await bankAccountRepository.create({
          workspace_id: workspaceId,
          chart_account_id: defaultChartAccountId,
          provider,
          provider_account_id: account.provider_account_id,
          is_active: true,
          ...fields,
        }),
      );
    }
    return results;
  },

  /**
   * Soft-delete a feed.
   *
   * Reconciled lines carry a journal, so removing the feed would orphan the
   * audit trail — refuse. Unmatched/ignored lines are raw feed data with no GL
   * footprint, so they are hard-deleted: the row keeps the (bank_account_id,
   * external_id) unique index occupied, which would block a later re-import of
   * the same window after the merchant reconnects.
   */
  async remove(workspaceId, id) {
    const existing = await bankAccountRepository.findById(id, workspaceId);
    if (!existing) throw new NotFoundError('Bank account');

    const matched = await bankAccountRepository.countTransactions(id, workspaceId, {
      status: 'matched',
    });
    if (matched > 0) {
      throw new ValidationError(
        `Cannot delete a bank account with ${matched} reconciled transaction${matched === 1 ? '' : 's'} — deactivate it instead (set is_active=false).`,
      );
    }

    await sequelize.transaction(async (t) => {
      await ImportedTransaction.destroy({
        where: { workspace_id: workspaceId, bank_account_id: id },
        transaction: t,
      });
      await bankAccountRepository.softDelete(id, workspaceId, { transaction: t });
    });
    return { id, deleted: true };
  },
};

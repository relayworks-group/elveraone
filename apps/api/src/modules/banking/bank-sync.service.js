import { config } from '../../lib/config.js';
import { logger } from '../../lib/logger.js';
import { NotFoundError } from '../../lib/errors.js';
import { db } from '../../db/models/index.js';
import { bankAccountService } from '../bank-account/bank-account.service.js';
import { bankingRepository } from './banking.repository.js';
import { getBasiqClient, mapBasiqAccount, mapBasiqTransaction } from '../../integrations/basiq/index.js';
import { getPlaidClient, mapPlaidAccount, mapPlaidTransaction } from '../../integrations/plaid/index.js';

const { BankAccount } = db;
const DAY_MS = 86_400_000;

/**
 * Provider-agnostic bank-feed import (Jira 6.5 / 6.6).
 *
 * The only provider-specific parts are behind `adapters` below: how to list
 * accounts, how to list transactions for a window, and how to normalise each
 * payload. Everything after that — upserting feeds, deduping, advancing the
 * watermark, running the rules engine — is shared.
 */

const adapters = {
  basiq: {
    async listAccounts(connection) {
      const client = getBasiqClient();
      const raw = await client.listAccounts(connection.basiq_user_id);
      return raw.map(mapBasiqAccount);
    },
    async listTransactions(connection, { since }) {
      const client = getBasiqClient();
      const raw = await client.listTransactions(connection.basiq_user_id, { since });
      return { items: raw.map(mapBasiqTransaction), cursor: undefined };
    },
  },
  plaid: {
    async listAccounts(connection) {
      const client = getPlaidClient();
      const token = bankingRepository.getDecryptedToken('plaid', connection);
      const raw = await client.listAccounts(token);
      return raw.map(mapPlaidAccount);
    },
    async listTransactions(connection, { cursor }) {
      const client = getPlaidClient();
      const token = bankingRepository.getDecryptedToken('plaid', connection);
      // Plaid pages by opaque cursor rather than a date window; `initial` simply
      // means starting from no cursor at all.
      const { items, next_cursor: nextCursor } = await client.syncTransactions(token, { cursor });
      return { items: items.map(mapPlaidTransaction), cursor: nextCursor };
    },
  },
};

/**
 * How far back to read.
 *
 * Initial: `initialSyncDays` of history. Incremental: from a few days before
 * the watermark, because banks post settlement late — a transaction dated
 * Friday can appear on Monday, and a strict `> last_synced_at` window would
 * miss it forever. The overlap is free because dedup is by external_id.
 */
export function resolveSince(connection, mode, now = new Date()) {
  const lastSynced = connection.last_synced_at ? new Date(connection.last_synced_at) : null;
  if (mode === 'initial' || !lastSynced) {
    return new Date(now.getTime() - config.banking.initialSyncDays * DAY_MS);
  }
  return new Date(lastSynced.getTime() - config.banking.incrementalOverlapDays * DAY_MS);
}

// Late-bound so the reconciliation module can import banking without a cycle.
async function resolveApplyRules() {
  try {
    const mod = await import('../reconciliation/reconciliation.service.js');
    const fn = mod.reconciliationService?.applyRulesTo;
    return typeof fn === 'function' ? fn.bind(mod.reconciliationService) : null;
  } catch {
    return null;
  }
}

export const bankSyncService = {
  /**
   * Import one connection's accounts and transactions.
   *
   * Not wrapped in a single transaction on purpose: a 90-day initial import is
   * thousands of rows across several accounts, and holding one transaction open
   * for the duration would risk lock-wait timeouts against the reconcile screen.
   * Every step is independently idempotent instead.
   */
  async syncConnection({ workspaceId, provider, connectionId, mode = 'incremental' }) {
    const connection = await bankingRepository.findConnection(provider, connectionId, workspaceId);
    if (!connection) throw new NotFoundError('Bank connection');
    if (connection.status === 'revoked') {
      logger.info({ provider, connectionId }, 'Skipping sync for a revoked connection');
      return { skipped: 'revoked', accounts: 0, imported: 0 };
    }

    const adapter = adapters[provider];
    const startedAt = new Date();

    // 1. Provider accounts → bank_accounts.
    const providerAccounts = await adapter.listAccounts(connection);
    const bankAccounts = await bankAccountService.upsertFromProvider(workspaceId, {
      provider,
      connectionId: connection.id,
      accounts: providerAccounts,
    });
    const byProviderId = new Map(bankAccounts.map((b) => [b.provider_account_id, b]));

    // 2. Transactions for the window, grouped by the account they belong to.
    const since = resolveSince(connection, mode, startedAt);
    const cursorColumn = provider === 'plaid' ? 'sync_cursor' : 'last_sync_cursor';
    const { items, cursor } = await adapter.listTransactions(connection, {
      since,
      cursor: mode === 'initial' ? null : connection[cursorColumn] || null,
    });

    const grouped = new Map();
    for (const item of items) {
      if (!item.provider_account_id || !item.date) continue;
      if (!grouped.has(item.provider_account_id)) grouped.set(item.provider_account_id, []);
      grouped.get(item.provider_account_id).push(item);
    }

    // 3. Dedup-insert per feed.
    const freshIds = [];
    for (const [providerAccountId, rows] of grouped) {
      const feed = byProviderId.get(providerAccountId);
      // A transaction for an account the merchant hasn't linked — skip rather
      // than invent a feed for it.
      if (!feed) continue;
      const ids = await bankingRepository.insertTransactions(workspaceId, feed.id, rows);
      freshIds.push(...ids);
    }

    // 4. Advance the watermark and refresh each feed's own sync stamp.
    await bankingRepository.markSynced(provider, connection.id, workspaceId, {
      cursor,
      syncedAt: startedAt,
    });
    if (bankAccounts.length) {
      await BankAccount.update(
        { last_synced_at: startedAt },
        { where: { id: bankAccounts.map((b) => b.id) } },
      );
    }

    // 5. Rules engine over just the new rows. Non-fatal: a bad rule must not
    // fail a sync that has already imported successfully.
    let ruleResult = { auto_matched: 0, suggested: 0 };
    if (freshIds.length) {
      const applyRules = await resolveApplyRules();
      if (applyRules) {
        try {
          ruleResult = await applyRules(workspaceId, freshIds);
        } catch (err) {
          logger.warn({ err: err.message, workspaceId }, 'Rules engine failed after import');
        }
      }
    }

    logger.info(
      {
        provider,
        connectionId,
        mode,
        accounts: bankAccounts.length,
        imported: freshIds.length,
        ...ruleResult,
      },
      'Bank feed synced',
    );
    return { accounts: bankAccounts.length, imported: freshIds.length, ...ruleResult };
  },

  /**
   * Record a terminal sync failure. Called from the worker's `failed` hook once
   * retries are exhausted (or immediately for a non-retryable error), so the UI
   * can prompt a reconnect instead of showing a silently stale feed.
   */
  async markConnectionFailed(workspaceId, provider, connectionId, err) {
    return bankingRepository.markConnectionFailed(provider, connectionId, workspaceId, {
      code: err?.code,
      message: err?.message,
    });
  },
};

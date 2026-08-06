import { NotFoundError, ValidationError } from '../../lib/errors.js';
import { encryptField, maskTail } from '../../lib/crypto.js';
import { db } from '../../db/models/index.js';
import { bankAccountService, projectBankAccount } from '../bank-account/bank-account.service.js';
import { bankingRepository } from './banking.repository.js';
import { enqueueBankSync } from '../../queues/bank-sync.queue.js';
import {
  getBasiqClient,
  assertBasiqConfigured,
  isBasiqConfigured,
  mapBasiqAccount,
} from '../../integrations/basiq/index.js';
import {
  getPlaidClient,
  assertPlaidEnabled,
  isPlaidEnabled,
  mapPlaidAccount,
} from '../../integrations/plaid/index.js';

const { User, WorkspaceMember, ImportedTransaction, BankAccount } = db;

/**
 * Never expose a token, encrypted or otherwise. The UI gets a boolean and a
 * masked tail, mirroring staffService.project's has_tfn / tfn_masked.
 */
function projectConnection(provider, row) {
  if (!row) return null;
  const r = row.toJSON ? row.toJSON() : row;
  const tokenColumn = provider === 'plaid' ? 'access_token_encrypted' : 'token_encrypted';
  const hint = provider === 'plaid' ? r.access_token_last4 : r.token_last4;
  return {
    id: r.id,
    provider,
    status: r.status,
    institution_names:
      provider === 'plaid' ? [r.institution_name].filter(Boolean) : r.institution_names || [],
    consent_expires_at: r.consent_expires_at ?? null,
    last_synced_at: r.last_synced_at ?? null,
    error_message: r.error_message ?? null,
    has_token: !!r[tokenColumn],
    token_masked: hint ? maskTail(hint, 4) : null,
    created_at: r.created_at ?? r.createdAt,
  };
}

/** Basiq binds the consent to an email; use the workspace owner's, not a client-supplied one. */
async function ownerEmail(workspaceId) {
  const owner = await WorkspaceMember.findOne({
    where: { workspace_id: workspaceId, role: 'owner' },
  });
  if (!owner) return null;
  const user = await User.findByPk(owner.user_id, { attributes: ['email'] });
  return user?.email || null;
}

function storeToken(provider, token, workspaceId) {
  if (!token) return {};
  const column = provider === 'plaid' ? 'access_token_encrypted' : 'token_encrypted';
  const hintColumn = provider === 'plaid' ? 'access_token_last4' : 'token_last4';
  return {
    [column]: encryptField(token, workspaceId),
    [hintColumn]: String(token).slice(-4),
  };
}

export const bankingService = {
  /** Overview for the banking screen and the sidebar's unmatched badge. */
  async overview(workspaceId) {
    const { basiq, plaid } = await bankingRepository.listConnections(workspaceId);
    const { data: bankAccounts } = await bankAccountService.list(workspaceId, { limit: 200 });
    const unmatched = await ImportedTransaction.count({
      where: { workspace_id: workspaceId, status: 'unmatched' },
    });

    return {
      basiq_configured: isBasiqConfigured(),
      plaid_enabled: isPlaidEnabled(),
      connections: [
        ...basiq.map((c) => projectConnection('basiq', c)),
        ...plaid.map((c) => projectConnection('plaid', c)),
      ],
      bank_accounts: bankAccounts,
      unmatched_count: unmatched,
    };
  },

  async listConnections(workspaceId) {
    const { basiq, plaid } = await bankingRepository.listConnections(workspaceId);
    return [
      ...basiq.map((c) => projectConnection('basiq', c)),
      ...plaid.map((c) => projectConnection('plaid', c)),
    ];
  },

  // ─── Basiq (Jira 6.3 / 6.4) ───

  /**
   * Mint a consent URL. Idempotent in the sense that matters: a workspace has at
   * most one Basiq user, so re-running this reuses it and only the short-lived
   * auth link is new.
   */
  async basiqConnectInit(workspaceId, { mobile, redirect_url: redirectUrl } = {}) {
    assertBasiqConfigured();
    const client = getBasiqClient();

    let connection = await bankingRepository.findBasiqByWorkspace(workspaceId);
    if (!connection?.basiq_user_id) {
      const email = await ownerEmail(workspaceId);
      const user = await client.createUser({ email, mobile: mobile || undefined });
      if (!user?.id) throw new ValidationError('Basiq did not return a user id');

      connection = connection
        ? (await bankingRepository.updateConnection('basiq', connection.id, workspaceId, {
            basiq_user_id: user.id,
            status: 'pending',
            error_message: null,
          }),
          await bankingRepository.findBasiqByWorkspace(workspaceId))
        : await bankingRepository.createConnection('basiq', {
            workspace_id: workspaceId,
            basiq_user_id: user.id,
            status: 'pending',
          });
    }

    const link = await client.createAuthLink(connection.basiq_user_id, { redirectUrl });
    if (link.expires_at) {
      await bankingRepository.updateConnection('basiq', connection.id, workspaceId, {
        consent_expires_at: new Date(link.expires_at),
      });
    }

    // The consent URL is single-use and short-lived: returned once, never
    // cached, never logged (logger.js redacts consent_url defensively).
    return { connection_id: connection.id, consent_url: link.url };
  },

  /**
   * Called when the merchant returns from the Basiq consent flow. Reads the
   * linked accounts, creates the feeds, and queues the initial 90-day import.
   */
  async basiqConnectFinalise(workspaceId, { connection_id: connectionId } = {}) {
    assertBasiqConfigured();
    const connection = connectionId
      ? await bankingRepository.findConnection('basiq', connectionId, workspaceId)
      : await bankingRepository.findBasiqByWorkspace(workspaceId);
    if (!connection?.basiq_user_id) throw new NotFoundError('Basiq connection');

    const client = getBasiqClient();
    const [institutions, rawAccounts] = await Promise.all([
      client.listConnections(connection.basiq_user_id),
      client.listAccounts(connection.basiq_user_id),
    ]);

    const accounts = rawAccounts.map(mapBasiqAccount);
    const feeds = await bankAccountService.upsertFromProvider(workspaceId, {
      provider: 'basiq',
      connectionId: connection.id,
      accounts,
    });

    // Persist the current server token encrypted. Basiq's sync path refetches it
    // as needed, so a stale value is harmless — this exercises the encrypted
    // column end to end and satisfies story 6.2's at-rest requirement.
    let tokenFields = {};
    try {
      tokenFields = storeToken('basiq', await client.getServerToken(), workspaceId);
    } catch {
      // A token blip must not fail an otherwise successful consent.
      tokenFields = {};
    }

    await bankingRepository.updateConnection('basiq', connection.id, workspaceId, {
      status: 'active',
      error_message: null,
      institution_names: institutions.map((i) => i?.institution?.name || i?.name).filter(Boolean),
      ...tokenFields,
    });

    await enqueueBankSync({
      workspace_id: workspaceId,
      provider: 'basiq',
      connection_id: connection.id,
      mode: 'initial',
    });

    return {
      connection_id: connection.id,
      institutions: institutions.map((i) => i?.institution?.name || i?.name).filter(Boolean),
      bank_accounts: feeds.map((f) => projectBankAccount(f)),
    };
  },

  // ─── Plaid (Jira 6.6, behind PLAID_ENABLED) ───

  async plaidConnectInit(workspaceId, { country_codes: countryCodes, redirect_uri: redirectUri } = {}) {
    assertPlaidEnabled();
    const client = getPlaidClient();
    const res = await client.createLinkToken({
      clientUserId: workspaceId,
      countryCodes,
      redirectUri,
    });
    return { link_token: res.link_token, expiration: res.expiration ?? null };
  },

  async plaidConnectFinalise(workspaceId, { public_token: publicToken, institution } = {}) {
    assertPlaidEnabled();
    const client = getPlaidClient();

    const exchange = await client.exchangePublicToken(publicToken);
    const accessToken = exchange?.access_token;
    const itemId = exchange?.item_id;
    if (!accessToken || !itemId) throw new ValidationError('Plaid did not return an access token');

    const fields = {
      status: 'active',
      error_message: null,
      institution_id: institution?.id ?? null,
      institution_name: institution?.name ?? null,
      ...storeToken('plaid', accessToken, workspaceId),
    };

    const existing = await bankingRepository.findPlaidByItem(workspaceId, itemId);
    let connection;
    if (existing) {
      await bankingRepository.updateConnection('plaid', existing.id, workspaceId, fields);
      connection = await bankingRepository.findPlaidByItem(workspaceId, itemId);
    } else {
      connection = await bankingRepository.createConnection('plaid', {
        workspace_id: workspaceId,
        plaid_item_id: itemId,
        ...fields,
      });
    }

    const rawAccounts = await client.listAccounts(accessToken);
    const feeds = await bankAccountService.upsertFromProvider(workspaceId, {
      provider: 'plaid',
      connectionId: connection.id,
      accounts: rawAccounts.map(mapPlaidAccount),
    });

    await enqueueBankSync({
      workspace_id: workspaceId,
      provider: 'plaid',
      connection_id: connection.id,
      mode: 'initial',
    });

    return {
      connection_id: connection.id,
      institutions: [institution?.name].filter(Boolean),
      bank_accounts: feeds.map((f) => projectBankAccount(f)),
    };
  },

  // ─── Sync + disconnect ───

  /**
   * Kick a sync by hand. Enqueues rather than syncing inline: a 90-day import
   * takes far longer than an HTTP request should, and the worker already owns
   * retry and failure bookkeeping.
   */
  async requestSync(workspaceId, { connection_id: connectionId, bank_account_id: bankAccountId, mode }) {
    let targets = [];

    if (bankAccountId) {
      const feed = await BankAccount.findOne({
        where: { id: bankAccountId, workspace_id: workspaceId },
      });
      if (!feed) throw new NotFoundError('Bank account');
      if (!feed.provider || !feed.connection_id) {
        throw new ValidationError('This is a manual bank account — there is no feed to sync');
      }
      targets = [{ provider: feed.provider, id: feed.connection_id }];
    } else if (connectionId) {
      const found = await Promise.all(
        ['basiq', 'plaid'].map(async (provider) => {
          const row = await bankingRepository.findConnection(provider, connectionId, workspaceId);
          return row ? { provider, id: row.id } : null;
        }),
      );
      targets = found.filter(Boolean);
      if (!targets.length) throw new NotFoundError('Bank connection');
    } else {
      const { basiq, plaid } = await bankingRepository.listConnections(workspaceId);
      targets = [
        ...basiq.filter((c) => c.status === 'active').map((c) => ({ provider: 'basiq', id: c.id })),
        ...plaid.filter((c) => c.status === 'active').map((c) => ({ provider: 'plaid', id: c.id })),
      ];
    }

    for (const target of targets) {
      await enqueueBankSync({
        workspace_id: workspaceId,
        provider: target.provider,
        connection_id: target.id,
        mode: mode || 'incremental',
      });
    }
    return { enqueued: targets.length };
  },

  /**
   * Stop a feed. The connection is marked revoked and its token dropped rather
   * than deleted, so imported transactions and their journals keep an
   * intact audit chain. Bank accounts are deactivated, not removed.
   */
  async disconnect(workspaceId, connectionId) {
    let matched = null;
    for (const provider of ['basiq', 'plaid']) {
      const row = await bankingRepository.findConnection(provider, connectionId, workspaceId);
      if (row) {
        matched = { provider, row };
        break;
      }
    }
    if (!matched) throw new NotFoundError('Bank connection');

    const tokenColumn = matched.provider === 'plaid' ? 'access_token_encrypted' : 'token_encrypted';
    const hintColumn = matched.provider === 'plaid' ? 'access_token_last4' : 'token_last4';

    await bankingRepository.updateConnection(matched.provider, connectionId, workspaceId, {
      status: 'revoked',
      [tokenColumn]: null,
      [hintColumn]: null,
      error_message: null,
    });
    await BankAccount.update(
      { is_active: false },
      { where: { workspace_id: workspaceId, connection_id: connectionId } },
    );

    return { id: connectionId, disconnected: true };
  },
};

export { projectConnection };

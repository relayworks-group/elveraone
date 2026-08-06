import { Op } from 'sequelize';
import { db } from '../../db/models/index.js';
import { generateId } from '../../lib/ids.js';
import { decryptField } from '../../lib/crypto.js';

const { BasiqConnection, PlaidConnection, ImportedTransaction } = db;

// One place that knows which model and which token column belongs to which
// provider, so the sync path can stay provider-agnostic.
const PROVIDERS = {
  basiq: { model: BasiqConnection, tokenColumn: 'token_encrypted', cursorColumn: 'last_sync_cursor' },
  plaid: {
    model: PlaidConnection,
    tokenColumn: 'access_token_encrypted',
    cursorColumn: 'sync_cursor',
  },
};

export function connectionModel(provider) {
  const entry = PROVIDERS[provider];
  if (!entry) throw new Error(`Unknown bank feed provider: ${provider}`);
  return entry;
}

export const bankingRepository = {
  async findConnection(provider, id, workspaceId, opts = {}) {
    const { model } = connectionModel(provider);
    return model.findOne({ where: { id, workspace_id: workspaceId }, ...opts });
  },

  /** Basiq is one consent per workspace, so the workspace is the natural key. */
  async findBasiqByWorkspace(workspaceId, opts = {}) {
    return BasiqConnection.findOne({ where: { workspace_id: workspaceId }, ...opts });
  },

  async findPlaidByItem(workspaceId, itemId, opts = {}) {
    return PlaidConnection.findOne({
      where: { workspace_id: workspaceId, plaid_item_id: itemId },
      ...opts,
    });
  },

  async listConnections(workspaceId) {
    const [basiq, plaid] = await Promise.all([
      BasiqConnection.findAll({ where: { workspace_id: workspaceId } }),
      PlaidConnection.findAll({ where: { workspace_id: workspaceId } }),
    ]);
    return { basiq, plaid };
  },

  /** Active connections whose watermark is older than `staleBefore`. */
  async listSyncable(provider, { workspaceId, staleBefore } = {}) {
    const { model } = connectionModel(provider);
    const where = { status: 'active' };
    if (workspaceId) where.workspace_id = workspaceId;
    if (staleBefore) {
      where[Op.or] = [{ last_synced_at: null }, { last_synced_at: { [Op.lt]: staleBefore } }];
    }
    return model.findAll({ where });
  },

  async createConnection(provider, data) {
    const { model } = connectionModel(provider);
    return model.create({ id: generateId(), ...data });
  },

  async updateConnection(provider, id, workspaceId, data) {
    const { model } = connectionModel(provider);
    const [count] = await model.update(data, { where: { id, workspace_id: workspaceId } });
    return count > 0;
  },

  /**
   * Record a terminal failure on a connection.
   *
   * `revoked` is reserved for causes the merchant must fix by re-consenting;
   * everything else is `error`, which the sweep will retry. The message is
   * truncated and never contains a token.
   */
  async markConnectionFailed(provider, id, workspaceId, { code, message }) {
    const terminal = ['basiq_consent_revoked', 'basiq_connection_missing', 'plaid_item_login_required'];
    return this.updateConnection(provider, id, workspaceId, {
      status: terminal.includes(code) ? 'revoked' : 'error',
      error_message: message ? String(message).slice(0, 500) : null,
    });
  },

  async markSynced(provider, id, workspaceId, { cursor, syncedAt = new Date() } = {}) {
    const { cursorColumn } = connectionModel(provider);
    const patch = { last_synced_at: syncedAt, status: 'active', error_message: null };
    if (cursor !== undefined) patch[cursorColumn] = cursor;
    return this.updateConnection(provider, id, workspaceId, patch);
  },

  /**
   * Decrypt a stored provider token.
   *
   * INTERNAL ONLY — the sync path calls this and nothing else does. It is
   * deliberately never wired to an HTTP handler, mirroring
   * staffService.getBankDetails.
   */
  getDecryptedToken(provider, connection) {
    const { tokenColumn } = connectionModel(provider);
    const payload = connection?.[tokenColumn];
    if (!payload) return null;
    return decryptField(payload, connection.workspace_id);
  },

  /**
   * Insert feed rows, skipping any whose (bank_account_id, external_id) is
   * already present.
   *
   * `bulkCreate` bypasses the model's beforeCreate hook, so ids are minted
   * inline — the same trap writeJournal documents. `ignoreDuplicates` leans on
   * the unique index, which is why external_id is NOT NULL: MySQL exempts NULL
   * columns from UNIQUE, so a null would silently re-import the whole window.
   *
   * Returns the ids that were actually inserted, so the caller can run the rules
   * engine over just the new rows.
   */
  async insertTransactions(workspaceId, bankAccountId, rows) {
    if (!rows.length) return [];

    const externalIds = rows.map((r) => r.external_id).filter(Boolean);
    const existing = await ImportedTransaction.findAll({
      where: { bank_account_id: bankAccountId, external_id: { [Op.in]: externalIds } },
      attributes: ['external_id'],
      raw: true,
    });
    const seen = new Set(existing.map((e) => e.external_id));

    // De-dupe within the batch too: a provider can return the same line twice
    // across an overlapping page boundary, which would trip the unique index.
    const batchSeen = new Set();
    const toInsert = [];
    for (const row of rows) {
      if (!row.external_id || seen.has(row.external_id) || batchSeen.has(row.external_id)) continue;
      batchSeen.add(row.external_id);
      toInsert.push({
        id: generateId(),
        workspace_id: workspaceId,
        bank_account_id: bankAccountId,
        external_id: row.external_id,
        date: row.date,
        posted_at: row.posted_at ?? null,
        description: row.description ?? null,
        merchant_name: row.merchant_name ?? null,
        amount: row.amount,
        balance: row.balance ?? null,
        status: 'unmatched',
        raw: row.raw ?? null,
      });
    }
    if (!toInsert.length) return [];

    // Chunked so a 90-day initial import doesn't build one enormous statement.
    // ignoreDuplicates guards against a concurrent sync racing the same window.
    const CHUNK = 500;
    for (let i = 0; i < toInsert.length; i += CHUNK) {
      await ImportedTransaction.bulkCreate(toInsert.slice(i, i + CHUNK), {
        ignoreDuplicates: true,
      });
    }

    // ignoreDuplicates doesn't report what landed, so read back the ids that
    // now exist for the external ids we tried to write.
    const inserted = await ImportedTransaction.findAll({
      where: {
        bank_account_id: bankAccountId,
        external_id: { [Op.in]: toInsert.map((r) => r.external_id) },
      },
      attributes: ['id', 'external_id'],
      raw: true,
    });
    const wanted = new Set(toInsert.map((r) => r.external_id));
    return inserted.filter((r) => wanted.has(r.external_id)).map((r) => r.id);
  },
};

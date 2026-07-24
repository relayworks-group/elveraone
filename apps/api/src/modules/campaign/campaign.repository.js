import { Op } from 'sequelize';
import { db } from '../../db/models/index.js';

const { Campaign, CampaignSend } = db;

export const campaignRepository = {
  async list(workspaceId, { q, channel, status, trigger, cursor, limit }) {
    const where = { workspace_id: workspaceId };
    const and = [];

    if (channel) where.channel = channel;
    if (status) where.status = status;
    if (trigger) where.trigger = trigger;
    if (q) {
      where[Op.or] = [{ name: { [Op.like]: `%${q}%` } }, { subject: { [Op.like]: `%${q}%` } }];
    }

    if (cursor) {
      const [createdMs, lastId] = decodeCursor(cursor);
      if (createdMs && lastId) {
        and.push({
          [Op.or]: [
            { created_at: { [Op.lt]: new Date(createdMs) } },
            { [Op.and]: [{ created_at: new Date(createdMs) }, { id: { [Op.lt]: lastId } }] },
          ],
        });
      }
    }

    if (and.length) where[Op.and] = and;

    return Campaign.findAll({
      where,
      order: [
        ['created_at', 'DESC'],
        ['id', 'DESC'],
      ],
      // +1 sentinel so the service can detect another page
      limit: limit + 1,
    });
  },

  async findById(id, workspaceId) {
    return Campaign.findOne({ where: { id, workspace_id: workspaceId } });
  },

  async create(data) {
    return Campaign.create(data);
  },

  async update(id, workspaceId, data) {
    const [count] = await Campaign.update(data, { where: { id, workspace_id: workspaceId } });
    return count > 0;
  },

  // Atomically move a campaign into a dispatch state, but only from a
  // re-dispatchable status. Returns true iff this call won the transition, so
  // two concurrent sends (double-click) can't both enqueue a prepare job.
  async claimForDispatch(id, workspaceId, nextStatus) {
    const [count] = await Campaign.update(
      { status: nextStatus },
      {
        where: {
          id,
          workspace_id: workspaceId,
          status: { [Op.in]: ['draft', 'scheduled', 'paused', 'failed'] },
        },
      },
    );
    return count > 0;
  },

  async softDelete(id, workspaceId) {
    return Campaign.destroy({ where: { id, workspace_id: workspaceId } });
  },

  // ── Sends ──
  async bulkCreateSends(rows) {
    // ignoreDuplicates relies on the UNIQUE (campaign_id, customer_id)
    // constraint so a retried prepare never double-inserts a recipient.
    return CampaignSend.bulkCreate(rows, { ignoreDuplicates: true });
  },

  async findSendById(id, workspaceId) {
    return CampaignSend.findOne({ where: { id, workspace_id: workspaceId } });
  },

  async pendingSends(campaignId, workspaceId) {
    return CampaignSend.findAll({
      where: { campaign_id: campaignId, workspace_id: workspaceId, status: 'pending' },
    });
  },

  // Atomically claim a pending send for delivery (pending → sending) and bump
  // its attempt counter. Returns true only if THIS call won the claim, so two
  // concurrent deliver attempts can never both dispatch to the provider.
  async claimSend(id, workspaceId) {
    const [n] = await CampaignSend.update(
      { status: 'sending', attempts: db.sequelize.literal('attempts + 1') },
      { where: { id, workspace_id: workspaceId, status: 'pending' } },
    );
    return n > 0;
  },

  // Release a claimed send back to pending so a retry can re-claim it (used
  // when the provider call itself fails transiently).
  async releaseSend(id, workspaceId) {
    return CampaignSend.update(
      { status: 'pending' },
      { where: { id, workspace_id: workspaceId, status: 'sending' } },
    );
  },

  // Terminal transitions guarded on non-terminal state so a send is only
  // counted once, even if two jobs race. Return the affected-row count so the
  // caller increments the campaign counter iff the row actually transitioned.
  async markSent(id, workspaceId, messageId) {
    const [n] = await CampaignSend.update(
      { status: 'sent', provider_message_id: messageId, error: null, sent_at: new Date() },
      { where: { id, workspace_id: workspaceId, status: { [Op.notIn]: ['sent', 'failed'] } } },
    );
    return n;
  },

  async markFailed(id, workspaceId, errorMessage) {
    const [n] = await CampaignSend.update(
      { status: 'failed', error: String(errorMessage || '').slice(0, 500) },
      { where: { id, workspace_id: workspaceId, status: { [Op.notIn]: ['sent', 'failed'] } } },
    );
    return n;
  },

  async countSends(campaignId, workspaceId) {
    return CampaignSend.count({ where: { campaign_id: campaignId, workspace_id: workspaceId } });
  },

  // "Open" = not yet terminal. Includes in-flight ('sending') claims so a
  // campaign never finalizes while a deliver job is still running/retrying.
  async countOpenSends(campaignId, workspaceId) {
    return CampaignSend.count({
      where: {
        campaign_id: campaignId,
        workspace_id: workspaceId,
        status: { [Op.in]: ['pending', 'sending'] },
      },
    });
  },
};

function decodeCursor(cursor) {
  try {
    const decoded = Buffer.from(cursor, 'base64url').toString('utf8');
    const [ms, id] = decoded.split('_');
    if (!ms || !id) return [null, null];
    return [Number(ms), id];
  } catch {
    return [null, null];
  }
}

export function encodeCursor(row) {
  if (!row) return null;
  const ms = new Date(row.created_at ?? row.createdAt).getTime();
  return Buffer.from(`${ms}_${row.id}`, 'utf8').toString('base64url');
}

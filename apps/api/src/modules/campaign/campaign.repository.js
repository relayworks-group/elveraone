import { Op } from 'sequelize';
import { db } from '../../db/models/index.js';

const { Campaign, CampaignSend } = db;

export const campaignRepository = {
  async list(workspaceId, { q, channel, status, cursor, limit }) {
    const where = { workspace_id: workspaceId };
    const and = [];

    if (channel) where.channel = channel;
    if (status) where.status = status;
    if (q) and.push({ name: { [Op.like]: `%${q}%` } });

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

  async softDelete(id, workspaceId) {
    return Campaign.destroy({ where: { id, workspace_id: workspaceId } });
  },

  // ── Per-recipient send rows ──
  async findSend(campaignId, customerId) {
    return CampaignSend.findOne({ where: { campaign_id: campaignId, customer_id: customerId } });
  },

  /** Insert or update the send row for (campaign, customer). Idempotent. */
  async upsertSend(data) {
    const existing = await CampaignSend.findOne({
      where: { campaign_id: data.campaign_id, customer_id: data.customer_id },
    });
    if (existing) {
      await existing.update(data);
      return existing;
    }
    return CampaignSend.create(data);
  },

  async listSends(workspaceId, campaignId, { status, cursor, limit }) {
    const where = { workspace_id: workspaceId, campaign_id: campaignId };
    const and = [];
    if (status) where.status = status;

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

    return CampaignSend.findAll({
      where,
      order: [
        ['created_at', 'DESC'],
        ['id', 'DESC'],
      ],
      limit: limit + 1,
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
  const ms = new Date(row.created_at).getTime();
  return Buffer.from(`${ms}_${row.id}`, 'utf8').toString('base64url');
}

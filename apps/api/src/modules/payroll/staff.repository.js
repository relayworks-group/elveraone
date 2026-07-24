import { Op } from 'sequelize';
import { db } from '../../db/models/index.js';

const { StaffMember } = db;

export const staffRepository = {
  async list(workspaceId, { q, is_active, cursor, limit }) {
    const where = { workspace_id: workspaceId };
    const and = [];

    if (is_active !== undefined) where.is_active = is_active;
    if (q) {
      const like = `%${q}%`;
      and.push({
        [Op.or]: [
          { first_name: { [Op.like]: like } },
          { last_name: { [Op.like]: like } },
          { email: { [Op.like]: like } },
        ],
      });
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

    return StaffMember.findAll({
      where,
      order: [
        ['created_at', 'DESC'],
        ['id', 'DESC'],
      ],
      limit: limit + 1,
    });
  },

  async listActive(workspaceId, t) {
    return StaffMember.findAll({
      where: { workspace_id: workspaceId, is_active: true },
      order: [['created_at', 'ASC']],
      transaction: t,
    });
  },

  async findById(id, workspaceId, t) {
    return StaffMember.findOne({ where: { id, workspace_id: workspaceId }, transaction: t });
  },

  async softDelete(id, workspaceId) {
    return StaffMember.destroy({ where: { id, workspace_id: workspaceId } });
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

import { db } from '../../db/models/index.js';
import { Op } from 'sequelize';

const { SuperContribution, StaffMember } = db;

const staffInclude = {
  model: StaffMember,
  as: 'staffMember',
  attributes: ['id', 'first_name', 'last_name'],
};

export const superContributionRepository = {
  async list(workspaceId, { status, staff_member_id, cursor, limit }) {
    const where = { workspace_id: workspaceId };
    const and = [];
    if (status) where.status = status;
    if (staff_member_id) where.staff_member_id = staff_member_id;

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

    return SuperContribution.findAll({
      where,
      include: [staffInclude],
      order: [
        ['created_at', 'DESC'],
        ['id', 'DESC'],
      ],
      limit: limit + 1,
    });
  },

  async findById(id, workspaceId, t) {
    return SuperContribution.findOne({ where: { id, workspace_id: workspaceId }, transaction: t });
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

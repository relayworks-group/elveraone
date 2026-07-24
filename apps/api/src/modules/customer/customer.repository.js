import { Op } from 'sequelize';
import { db } from '../../db/models/index.js';

const { Customer } = db;

export function encodeCursor(row) {
  return `${new Date(row.created_at).getTime()}_${row.id}`;
}
function decodeCursor(cursor) {
  if (!cursor) return [null, null];
  const [ms, id] = cursor.split('_');
  const n = Number(ms);
  if (!Number.isFinite(n) || !id) return [null, null];
  return [n, id];
}

export const customerRepository = {
  async findById(id, workspaceId) {
    return Customer.findOne({ where: { id, workspace_id: workspaceId } });
  },

  async findByEmail(workspaceId, email) {
    return Customer.findOne({
      where: { workspace_id: workspaceId, email: String(email).trim().toLowerCase() },
      paranoid: false, // include soft-deleted so the unique check stays honest
    });
  },

  async create(data) {
    return Customer.create(data);
  },

  async update(id, workspaceId, data) {
    const [count] = await Customer.update(data, {
      where: { id, workspace_id: workspaceId },
    });
    return count > 0;
  },

  async softDelete(id, workspaceId) {
    return Customer.destroy({ where: { id, workspace_id: workspaceId } });
  },

  async list(workspaceId, { q, segment, status, tag, cursor, limit = 50 }) {
    const where = { workspace_id: workspaceId };
    const and = [];

    if (segment) where.segment = segment;
    if (status) where.status = status;
    if (q) {
      where[Op.or] = [
        { name: { [Op.like]: `%${q}%` } },
        { email: { [Op.like]: `%${q.toLowerCase()}%` } },
        { company: { [Op.like]: `%${q}%` } },
      ];
    }
    // Tag filter — JSON_CONTAINS uses MySQL's native JSON ops. We
    // store tags as a JSON array of strings; the query checks the
    // literal value is in the array.
    if (tag) {
      and.push(
        Customer.sequelize.literal(
          `JSON_CONTAINS(\`Customer\`.\`tags\`, ${Customer.sequelize.escape(JSON.stringify(tag))})`,
        ),
      );
    }
    if (cursor) {
      const [ms, lastId] = decodeCursor(cursor);
      if (ms && lastId) {
        and.push({
          [Op.or]: [
            { created_at: { [Op.lt]: new Date(ms) } },
            { [Op.and]: [{ created_at: new Date(ms) }, { id: { [Op.lt]: lastId } }] },
          ],
        });
      }
    }
    if (and.length) where[Op.and] = and;

    const rows = await Customer.findAll({
      where,
      order: [
        ['created_at', 'DESC'],
        ['id', 'DESC'],
      ],
      limit: limit + 1,
    });
    const hasMore = rows.length > limit;
    const sliced = hasMore ? rows.slice(0, limit) : rows;
    return {
      rows: sliced,
      nextCursor: hasMore ? encodeCursor(sliced[sliced.length - 1]) : null,
    };
  },
};

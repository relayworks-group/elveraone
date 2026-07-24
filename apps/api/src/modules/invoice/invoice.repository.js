import { Op } from 'sequelize';
import { db } from '../../db/models/index.js';

const { Invoice, InvoiceItem } = db;

export const invoiceRepository = {
  async list(workspaceId, { q, status, customer_id, cursor, limit }) {
    const where = { workspace_id: workspaceId };
    const and = [];

    if (status) where.status = status;
    if (customer_id) where.customer_id = customer_id;
    if (q) and.push({ invoice_number: { [Op.like]: `%${q}%` } });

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

    return Invoice.findAll({
      where,
      order: [
        ['created_at', 'DESC'],
        ['id', 'DESC'],
      ],
      limit: limit + 1,
    });
  },

  async findById(id, workspaceId) {
    return Invoice.findOne({
      where: { id, workspace_id: workspaceId },
      include: [{ model: InvoiceItem, as: 'items' }],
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

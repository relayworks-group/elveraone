import { Op } from 'sequelize';
import { db } from '../../db/models/index.js';

const { PurchaseOrder, PurchaseOrderItem } = db;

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

export const purchaseOrderRepository = {
  async findById(id, workspaceId) {
    return PurchaseOrder.findOne({ where: { id, workspace_id: workspaceId } });
  },

  async findItems(purchaseOrderId, workspaceId) {
    return PurchaseOrderItem.findAll({
      where: { purchase_order_id: purchaseOrderId, workspace_id: workspaceId },
      order: [['created_at', 'ASC']],
    });
  },

  async findHighestNumber(workspaceId, prefix) {
    const row = await PurchaseOrder.findOne({
      where: { workspace_id: workspaceId, po_number: { [Op.like]: `${prefix}%` } },
      order: [['po_number', 'DESC']],
      paranoid: false,
      attributes: ['po_number'],
      raw: true,
    });
    return row?.po_number || null;
  },

  async list(workspaceId, { q, status, cursor, limit = 50 }) {
    const where = { workspace_id: workspaceId };
    const and = [];
    if (status) where.status = status;
    if (q) {
      where[Op.or] = [{ supplier_name: { [Op.like]: `%${q}%` } }, { po_number: { [Op.like]: `%${q}%` } }];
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

    const rows = await PurchaseOrder.findAll({
      where,
      order: [
        ['created_at', 'DESC'],
        ['id', 'DESC'],
      ],
      limit: limit + 1,
    });
    const hasMore = rows.length > limit;
    const sliced = hasMore ? rows.slice(0, limit) : rows;
    return { rows: sliced, nextCursor: hasMore ? encodeCursor(sliced[sliced.length - 1]) : null };
  },
};

import { Op } from 'sequelize';
import { db } from '../../db/models/index.js';

const { Order, OrderItem } = db;

export const orderRepository = {
  async list(workspaceId, { q, status, channel, cursor, limit }) {
    const where = { workspace_id: workspaceId };
    const and = [];

    if (status) where.status = status;
    if (channel) where.channel = channel;

    if (q) {
      // Match on customer email or order id (the customer-facing
      // reference). Both fields are short — straight LIKE is fine on
      // the row counts a single workspace will ever see.
      where[Op.or] = [
        { contact_email: { [Op.like]: `%${q.toLowerCase()}%` } },
        { id: { [Op.like]: `${q}%` } },
      ];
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

    return Order.findAll({
      where,
      order: [
        ['created_at', 'DESC'],
        ['id', 'DESC'],
      ],
      limit: limit + 1,
    });
  },

  async findById(workspaceId, id) {
    return Order.findOne({ where: { id, workspace_id: workspaceId } });
  },

  async itemsForOrder(workspaceId, orderId) {
    return OrderItem.findAll({
      where: { workspace_id: workspaceId, order_id: orderId },
      order: [['created_at', 'ASC']],
    });
  },

  // Line + unit counts for a page of orders, in one grouped query (not N+1),
  // so the orders list can show "N items" without loading every line.
  async itemCountsForOrders(workspaceId, orderIds) {
    if (!orderIds?.length) return new Map();
    const rows = await OrderItem.findAll({
      where: { workspace_id: workspaceId, order_id: { [Op.in]: orderIds } },
      attributes: [
        'order_id',
        [db.sequelize.fn('COUNT', db.sequelize.col('id')), 'item_count'],
        [db.sequelize.fn('COALESCE', db.sequelize.fn('SUM', db.sequelize.col('qty')), 0), 'unit_count'],
      ],
      group: ['order_id'],
      raw: true,
    });
    return new Map(
      rows.map((r) => [r.order_id, { item_count: Number(r.item_count), unit_count: Number(r.unit_count) }]),
    );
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

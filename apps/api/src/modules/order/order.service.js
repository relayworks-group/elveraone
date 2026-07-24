import { NotFoundError } from '../../lib/errors.js';
import { orderRepository, encodeCursor } from './order.repository.js';

export const orderService = {
  async list(workspaceId, query) {
    const { q, status, channel, cursor, limit } = query;
    const rows = await orderRepository.list(workspaceId, { q, status, channel, cursor, limit });
    const hasMore = rows.length > limit;
    const data = hasMore ? rows.slice(0, limit) : rows;
    const next_cursor = hasMore ? encodeCursor(data[data.length - 1]) : null;
    return { data, next_cursor };
  },

  async getById(workspaceId, id) {
    const row = await orderRepository.findById(id, workspaceId);
    if (!row) throw new NotFoundError('Order');
    return row;
  },

  async update(workspaceId, id, data) {
    const existing = await orderRepository.findById(id, workspaceId);
    if (!existing) throw new NotFoundError('Order');
    await orderRepository.update(id, workspaceId, data);
    return orderRepository.findById(id, workspaceId);
  },
};

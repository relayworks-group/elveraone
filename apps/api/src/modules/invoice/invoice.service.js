import { NotFoundError } from '../../lib/errors.js';
import { invoiceRepository, encodeCursor } from './invoice.repository.js';

export const invoiceService = {
  async list(workspaceId, query) {
    const { q, status, customer_id, cursor, limit } = query;
    const rows = await invoiceRepository.list(workspaceId, { q, status, customer_id, cursor, limit });
    const hasMore = rows.length > limit;
    const data = hasMore ? rows.slice(0, limit) : rows;
    const next_cursor = hasMore ? encodeCursor(data[data.length - 1]) : null;
    return { data, next_cursor };
  },

  async getById(workspaceId, id) {
    const row = await invoiceRepository.findById(id, workspaceId);
    if (!row) throw new NotFoundError('Invoice');
    return row;
  },
};

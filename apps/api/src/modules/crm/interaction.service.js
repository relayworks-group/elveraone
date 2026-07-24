import { NotFoundError } from '../../lib/errors.js';
import { customerRepository } from './customer.repository.js';
import { interactionRepository, encodeCursor } from './interaction.repository.js';

export const interactionService = {
  async list(workspaceId, customerId, query) {
    // Ownership check — the customer must belong to this workspace.
    const customer = await customerRepository.findById(customerId, workspaceId);
    if (!customer) throw new NotFoundError('Customer');

    const { type, cursor, limit } = query;
    const rows = await interactionRepository.listByCustomer(workspaceId, customerId, { type, cursor, limit });
    const hasMore = rows.length > limit;
    const data = hasMore ? rows.slice(0, limit) : rows;
    const next_cursor = hasMore ? encodeCursor(data[data.length - 1]) : null;
    return { data, next_cursor };
  },

  async create(workspaceId, customerId, data, userId) {
    const customer = await customerRepository.findById(customerId, workspaceId);
    if (!customer) throw new NotFoundError('Customer');

    return interactionRepository.create({
      ...data,
      workspace_id: workspaceId,
      customer_id: customerId,
      created_by: userId || null,
      occurred_at: data.occurred_at || new Date(),
    });
  },
};

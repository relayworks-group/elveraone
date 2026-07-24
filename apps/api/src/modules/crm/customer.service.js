import { UniqueConstraintError } from 'sequelize';
import { ConflictError, NotFoundError } from '../../lib/errors.js';
import { customerRepository, encodeCursor } from './customer.repository.js';
import { segmentService } from './segment.service.js';

function normaliseEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : email;
}

function rethrowEmailConflict(err, email) {
  if (err instanceof UniqueConstraintError && email) {
    throw new ConflictError(`A customer with email "${email}" already exists in this workspace`);
  }
  throw err;
}

export const customerService = {
  async list(workspaceId, query) {
    const { q, tag, unsubscribed, segment_id, cursor, limit } = query;

    // Segment filter → resolve the segment's members to an id set first.
    let ids;
    if (segment_id) {
      ids = await segmentService.resolveMemberIds(workspaceId, segment_id);
    }

    const rows = await customerRepository.list(workspaceId, { q, tag, unsubscribed, ids, cursor, limit });
    const hasMore = rows.length > limit;
    const data = hasMore ? rows.slice(0, limit) : rows;
    const next_cursor = hasMore ? encodeCursor(data[data.length - 1]) : null;
    return { data, next_cursor };
  },

  async getById(workspaceId, id) {
    const row = await customerRepository.findById(id, workspaceId);
    if (!row) throw new NotFoundError('Customer');
    return row;
  },

  async create(workspaceId, data) {
    const email = normaliseEmail(data.email) || null;
    if (email) {
      const existing = await customerRepository.findByEmail(workspaceId, email);
      if (existing) {
        throw new ConflictError(`A customer with email "${email}" already exists in this workspace`);
      }
    }
    try {
      return await customerRepository.create({ ...data, email, workspace_id: workspaceId });
    } catch (err) {
      rethrowEmailConflict(err, email);
    }
  },

  async update(workspaceId, id, data) {
    const existing = await customerRepository.findById(id, workspaceId);
    if (!existing) throw new NotFoundError('Customer');

    const next = { ...data };
    if (next.email !== undefined) {
      next.email = normaliseEmail(next.email) || null;
      if (next.email && next.email !== existing.email) {
        const collision = await customerRepository.findByEmail(workspaceId, next.email);
        if (collision && collision.id !== id) {
          throw new ConflictError(`A customer with email "${next.email}" already exists in this workspace`);
        }
      }
    }

    try {
      await customerRepository.update(id, workspaceId, next);
    } catch (err) {
      rethrowEmailConflict(err, next.email);
    }
    return customerRepository.findById(id, workspaceId);
  },

  async remove(workspaceId, id) {
    const existing = await customerRepository.findById(id, workspaceId);
    if (!existing) throw new NotFoundError('Customer');
    await customerRepository.softDelete(id, workspaceId);
    return { id, deleted: true };
  },
};

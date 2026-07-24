import { UniqueConstraintError } from 'sequelize';
import { ConflictError, NotFoundError } from '../../lib/errors.js';
import { discountCodeRepository, encodeCursor } from './discount-code.repository.js';

function normaliseCode(code) {
  return typeof code === 'string' ? code.trim().toUpperCase() : code;
}

// Keep the legacy boolean in sync with the new combine_mode so any code
// still reading `combinable` (reports, exports) stays correct without
// having to learn the new model. Future cleanup: drop combinable once
// nothing reads it.
function syncCombinable(patch) {
  if (patch.combine_mode === undefined) return patch;
  return { ...patch, combinable: patch.combine_mode !== 'none' };
}

// The (workspace_id, code) unique index is the only unique key on the table,
// so when a code is supplied, any UniqueConstraintError thrown by an insert
// or update is by elimination a code collision.
function rethrowCodeConflict(err, code) {
  if (err instanceof UniqueConstraintError && code) {
    throw new ConflictError(`Discount code "${code}" already exists in this workspace`);
  }
  throw err;
}

export const discountCodeService = {
  async list(workspaceId, query) {
    const { q, is_active, cursor, limit } = query;
    const rows = await discountCodeRepository.list(workspaceId, {
      q,
      isActive: is_active,
      cursor,
      limit,
    });

    const hasMore = rows.length > limit;
    const data = hasMore ? rows.slice(0, limit) : rows;
    const next_cursor = hasMore ? encodeCursor(data[data.length - 1]) : null;
    return { data, next_cursor };
  },

  async getById(workspaceId, id) {
    const row = await discountCodeRepository.findById(id, workspaceId);
    if (!row) throw new NotFoundError('Discount code');
    return row;
  },

  async create(workspaceId, data) {
    const code = normaliseCode(data.code);
    const existing = await discountCodeRepository.findByCode(workspaceId, code);
    if (existing) {
      throw new ConflictError(`Discount code "${code}" already exists in this workspace`);
    }
    try {
      return await discountCodeRepository.create(
        syncCombinable({
          ...data,
          code,
          workspace_id: workspaceId,
        }),
      );
    } catch (err) {
      rethrowCodeConflict(err, code);
    }
  },

  async update(workspaceId, id, data) {
    const existing = await discountCodeRepository.findById(id, workspaceId);
    if (!existing) throw new NotFoundError('Discount code');

    const next = { ...data };
    if (typeof next.code === 'string') {
      next.code = normaliseCode(next.code);
      if (next.code !== existing.code) {
        const collision = await discountCodeRepository.findByCode(workspaceId, next.code);
        if (collision && collision.id !== id) {
          throw new ConflictError(`Discount code "${next.code}" already exists in this workspace`);
        }
      }
    }

    try {
      await discountCodeRepository.update(id, workspaceId, syncCombinable(next));
    } catch (err) {
      rethrowCodeConflict(err, next.code);
    }
    return discountCodeRepository.findById(id, workspaceId);
  },

  async remove(workspaceId, id) {
    const existing = await discountCodeRepository.findById(id, workspaceId);
    if (!existing) throw new NotFoundError('Discount code');
    await discountCodeRepository.softDelete(id, workspaceId);
    return { id, deleted: true };
  },
};

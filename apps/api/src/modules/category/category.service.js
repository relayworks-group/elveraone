import { UniqueConstraintError } from 'sequelize';
import { slugify } from '@elvera/shared/helpers';
import { ConflictError, NotFoundError } from '../../lib/errors.js';
import { categoryRepository } from './category.repository.js';

function rethrowSlugConflict(err, name) {
  if (err instanceof UniqueConstraintError) {
    throw new ConflictError(`A category named "${name}" already exists in this workspace`);
  }
  throw err;
}

export const categoryService = {
  async list(workspaceId, query) {
    return categoryRepository.list(workspaceId, query);
  },

  async create(workspaceId, { name, image_url }) {
    const slug = slugify(name);
    if (!slug) {
      throw new ConflictError('Category name must contain at least one letter or digit');
    }
    const existing = await categoryRepository.findBySlug(workspaceId, slug);
    if (existing) {
      throw new ConflictError(`A category named "${name}" already exists in this workspace`);
    }
    try {
      return await categoryRepository.create({
        workspace_id: workspaceId,
        name,
        slug,
        ...(image_url !== undefined ? { image_url } : {}),
      });
    } catch (err) {
      rethrowSlugConflict(err, name);
    }
  },

  async update(workspaceId, id, { name, image_url }) {
    const category = await categoryRepository.findById(id, workspaceId);
    if (!category) throw new NotFoundError('Category');
    const slug = slugify(name);
    if (!slug) {
      throw new ConflictError('Category name must contain at least one letter or digit');
    }
    if (slug !== category.slug) {
      const collision = await categoryRepository.findBySlug(workspaceId, slug);
      if (collision && collision.id !== id) {
        throw new ConflictError(`A category named "${name}" already exists in this workspace`);
      }
    }
    try {
      await categoryRepository.update(id, workspaceId, {
        name,
        slug,
        ...(image_url !== undefined ? { image_url } : {}),
      });
    } catch (err) {
      rethrowSlugConflict(err, name);
    }
    return categoryRepository.findById(id, workspaceId);
  },

  async remove(workspaceId, id) {
    const category = await categoryRepository.findById(id, workspaceId);
    if (!category) throw new NotFoundError('Category');
    await categoryRepository.softDelete(id, workspaceId);
    // Products with this category_id retain the foreign key — Sequelize won't
    // null it on a soft delete. A follow-up could orphan them; for now they
    // simply point to a deleted_at category that won't appear in lists.
    return { id, deleted: true };
  },
};

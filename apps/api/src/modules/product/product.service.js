import { ConflictError, NotFoundError } from '../../lib/errors.js';
import { encodeCursor, productRepository } from './product.repository.js';

export const productService = {
  async create(workspaceId, data) {
    if (data.sku) {
      const existing = await productRepository.findBySku(workspaceId, data.sku);
      if (existing) throw new ConflictError(`A product with SKU "${data.sku}" already exists`);
    }

    return productRepository.create({ ...data, workspace_id: workspaceId });
  },

  async update(workspaceId, id, data) {
    const product = await productRepository.findById(id, workspaceId);
    if (!product) throw new NotFoundError('Product');

    if (data.sku && data.sku !== product.sku) {
      const collision = await productRepository.findBySku(workspaceId, data.sku);
      if (collision && collision.id !== id) {
        throw new ConflictError(`A product with SKU "${data.sku}" already exists`);
      }
    }

    await productRepository.update(id, workspaceId, data);
    return productRepository.findById(id, workspaceId);
  },

  async getById(workspaceId, id) {
    const product = await productRepository.findById(id, workspaceId);
    if (!product) throw new NotFoundError('Product');
    return product;
  },

  async remove(workspaceId, id) {
    const product = await productRepository.findById(id, workspaceId);
    if (!product) throw new NotFoundError('Product');
    await productRepository.softDelete(id, workspaceId);
    return { id, deleted: true };
  },

  async list(workspaceId, query) {
    const { q, category_id, is_active, min_price, max_price, cursor, limit } = query;

    const rows = await productRepository.list(workspaceId, {
      q,
      categoryId: category_id,
      isActive: is_active,
      minPrice: min_price,
      maxPrice: max_price,
      cursor,
      limit,
    });

    // We requested limit+1 — if we got more than `limit`, slice and return a cursor.
    const hasMore = rows.length > limit;
    const data = hasMore ? rows.slice(0, limit) : rows;
    const nextCursor = hasMore ? encodeCursor(data[data.length - 1]) : null;

    return { data, next_cursor: nextCursor };
  },
};

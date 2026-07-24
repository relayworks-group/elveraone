import { UniqueConstraintError } from 'sequelize';
import { ConflictError, NotFoundError } from '../../lib/errors.js';
import { encodeCursor, productRepository } from './product.repository.js';

/**
 * Translate a Sequelize unique-constraint error on (workspace_id, sku) into
 * a ConflictError so the controller serialises it as 409 with a useful message.
 * Re-throws anything else.
 *
 * The (workspace_id, sku) unique index is the only unique key on the products
 * table, so when a SKU is provided in the request, any UniqueConstraintError
 * coming out of the create/update is by elimination a SKU collision. Sequelize
 * sometimes returns the index name in `err.fields` instead of the column name,
 * so we don't rely on `'sku' in fields` alone — see the migration's
 * `products_workspace_sku_unique` index.
 */
function rethrowSkuConflict(err, sku) {
  if (err instanceof UniqueConstraintError && sku) {
    throw new ConflictError(`A product with SKU "${sku}" already exists in this workspace`);
  }
  throw err;
}

export const productService = {
  async create(workspaceId, data) {
    if (data.sku) {
      const existing = await productRepository.findBySku(workspaceId, data.sku);
      if (existing) {
        throw new ConflictError(`A product with SKU "${data.sku}" already exists in this workspace`);
      }
    }

    try {
      return await productRepository.create({ ...data, workspace_id: workspaceId });
    } catch (err) {
      rethrowSkuConflict(err, data.sku);
    }
  },

  async update(workspaceId, id, data) {
    const product = await productRepository.findById(id, workspaceId);
    if (!product) throw new NotFoundError('Product');

    if (data.sku && data.sku !== product.sku) {
      const collision = await productRepository.findBySku(workspaceId, data.sku);
      if (collision && collision.id !== id) {
        throw new ConflictError(`A product with SKU "${data.sku}" already exists in this workspace`);
      }
    }

    try {
      await productRepository.update(id, workspaceId, data);
    } catch (err) {
      rethrowSkuConflict(err, data.sku);
    }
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
    const {
      q,
      category_id,
      visible_website,
      visible_pos,
      visible_wholesale,
      tag,
      low_stock,
      min_price,
      max_price,
      cursor,
      limit,
    } = query;

    const rows = await productRepository.list(workspaceId, {
      q,
      categoryId: category_id,
      visibleWebsite: visible_website,
      visiblePos: visible_pos,
      visibleWholesale: visible_wholesale,
      tag,
      lowStock: low_stock,
      minPrice: min_price,
      maxPrice: max_price,
      cursor,
      limit,
    });

    const hasMore = rows.length > limit;
    const data = hasMore ? rows.slice(0, limit) : rows;
    const nextCursor = hasMore ? encodeCursor(data[data.length - 1]) : null;

    return { data, next_cursor: nextCursor };
  },
};

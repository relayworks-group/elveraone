import { Op, col, where as sqWhere, literal } from 'sequelize';
import { db } from '../../db/models/index.js';
import { sequelize } from '../../db/connection.js';

const { Product } = db;

export const productRepository = {
  async findById(id, workspaceId) {
    return Product.findOne({ where: { id, workspace_id: workspaceId } });
  },

  async findBySku(workspaceId, sku) {
    return Product.findOne({ where: { workspace_id: workspaceId, sku } });
  },

  async create(data) {
    return Product.create(data);
  },

  async update(id, workspaceId, data) {
    const [count] = await Product.update(data, {
      where: { id, workspace_id: workspaceId },
    });
    return count > 0;
  },

  async softDelete(id, workspaceId) {
    // paranoid: true on the model causes destroy() to set deleted_at instead
    // of removing the row.
    return Product.destroy({ where: { id, workspace_id: workspaceId } });
  },

  /**
   * Workspace-scoped, cursor-paginated list with optional filters.
   *
   * Cursor is the last item's created_at + id encoded as `<ms>_<ulid>` so we
   * can paginate deterministically even when many rows share the same
   * created_at (rare with ms precision, but defensive).
   */
  async list(
    workspaceId,
    {
      q,
      categoryId,
      visibleWebsite,
      visiblePos,
      visibleWholesale,
      tag,
      lowStock,
      minPrice,
      maxPrice,
      cursor,
      limit,
    },
  ) {
    const where = { workspace_id: workspaceId };
    const and = [];

    if (typeof visibleWebsite === 'boolean') where.visible_website = visibleWebsite;
    if (typeof visiblePos === 'boolean') where.visible_pos = visiblePos;
    if (typeof visibleWholesale === 'boolean') where.visible_wholesale = visibleWholesale;
    if (categoryId) where.category_id = categoryId;
    if (tag) {
      and.push(literal(`JSON_CONTAINS(tags, ${sequelize.escape(JSON.stringify(tag))})`));
    }

    if (minPrice != null || maxPrice != null) {
      where.price = {};
      if (minPrice != null) where.price[Op.gte] = minPrice;
      if (maxPrice != null) where.price[Op.lte] = maxPrice;
    }

    if (q) {
      where[Op.or] = [
        { name: { [Op.like]: `%${q}%` } },
        { sku: { [Op.like]: `%${q}%` } },
        { description: { [Op.like]: `%${q}%` } },
      ];
    }

    if (lowStock) {
      and.push(
        { track_inventory: true },
        { low_stock_threshold: { [Op.ne]: null } },
        sqWhere(col('stock_quantity'), Op.lte, col('low_stock_threshold')),
      );
    }

    if (cursor) {
      const [createdMs, lastId] = decodeCursor(cursor);
      if (createdMs && lastId) {
        // strictly-older-than (createdAt, id) tuple
        and.push({
          [Op.or]: [
            { created_at: { [Op.lt]: new Date(createdMs) } },
            {
              [Op.and]: [{ created_at: new Date(createdMs) }, { id: { [Op.lt]: lastId } }],
            },
          ],
        });
      }
    }

    if (and.length) where[Op.and] = and;

    const rows = await Product.findAll({
      where,
      order: [
        ['created_at', 'DESC'],
        ['id', 'DESC'],
      ],
      // +1 sentinel so the service can tell if there's another page
      limit: limit + 1,
    });

    return rows;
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

export function encodeCursor(product) {
  if (!product) return null;
  const ms = new Date(product.created_at).getTime();
  return Buffer.from(`${ms}_${product.id}`, 'utf8').toString('base64url');
}

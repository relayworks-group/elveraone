import { Op, fn, col, where as sqWhere } from 'sequelize';
import { db } from '../../db/models/index.js';

const { Product, ProductVariation, Category } = db;

export const inventoryRepository = {
  /**
   * Workspace-scoped product list filtered for inventory purposes:
   *   - `track_inventory = true`
   *   - not soft-deleted
   *   - optional `low_stock_only` (stock <= threshold, threshold non-null)
   *   - optional `q` search across name + sku
   *
   * Ordering matches the product list convention: `(created_at DESC, id DESC)`
   * with a cursor encoded as `<ms>_<ulid>`.
   *
   * NOTE: when the order module ships, the `shortfall > 0` half of
   * `low_stock_only` will need to join on a 30-day order_items aggregate.
   * Right now `avg_monthly_sales = 0` for everyone, so shortfall is always 0
   * and the threshold check is the only meaningful filter.
   */
  async listInventoryProducts(workspaceId, { q, lowStockOnly, cursor, limit }) {
    const where = {
      workspace_id: workspaceId,
      track_inventory: true,
    };
    const and = [];

    // NOTE: inventory intentionally does NOT filter on channel visibility —
    // a product can be tracked for stock while hidden/unpublished (e.g. a draft
    // or a line held back from the storefront). Gating on visibility here hid
    // tracked-but-hidden products from the stock view. `track_inventory` is the
    // correct scope for this list.

    if (q) {
      and.push({
        [Op.or]: [{ name: { [Op.like]: `%${q}%` } }, { sku: { [Op.like]: `%${q}%` } }],
      });
    }

    if (lowStockOnly) {
      and.push(
        { low_stock_threshold: { [Op.ne]: null } },
        sqWhere(col('stock_quantity'), Op.lte, col('low_stock_threshold')),
      );
    }

    if (cursor) {
      const [createdMs, lastId] = decodeCursor(cursor);
      if (createdMs && lastId) {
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

    return Product.findAll({
      where,
      attributes: [
        'id',
        'workspace_id',
        'name',
        'sku',
        'image_url',
        'stock_quantity',
        'low_stock_threshold',
        'has_variations',
        'category_id',
        'created_at',
      ],
      include: [
        {
          model: Category,
          as: 'category',
          attributes: ['id', 'name', 'slug'],
          required: false,
        },
      ],
      order: [
        ['created_at', 'DESC'],
        ['id', 'DESC'],
      ],
      // +1 sentinel so the service can detect another page
      limit: limit + 1,
    });
  },

  /**
   * Sum active-variation stock per product, scoped to one workspace.
   * Returns a map of `productId -> { totalStock, count }`.
   */
  async variationStockByProduct(workspaceId, productIds) {
    if (!productIds.length) return new Map();

    const rows = await ProductVariation.findAll({
      where: {
        workspace_id: workspaceId,
        product_id: { [Op.in]: productIds },
        is_active: true,
      },
      attributes: [
        'product_id',
        [fn('COALESCE', fn('SUM', col('stock_quantity')), 0), 'total_stock'],
        [fn('COUNT', col('id')), 'count'],
      ],
      group: ['product_id'],
      raw: true,
    });

    const map = new Map();
    for (const r of rows) {
      map.set(r.product_id, {
        totalStock: Number(r.total_stock) || 0,
        count: Number(r.count) || 0,
      });
    }
    return map;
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

import { db } from '../../db/models/index.js';
import { round2 } from '../journal/gst.js';

const { sequelize } = db;

/**
 * Weighted-average purchase cost for a product, sourced per-PO (the products
 * table intentionally has no cost column — see the prune-product-fields
 * migration). Averages unit_cost over all received purchase-order lines for the
 * product. Returns 0 when the product has never been received.
 */
export async function weightedAverageCost(workspaceId, productId, t) {
  const [rows] = await sequelize.query(
    `SELECT SUM(quantity_received * unit_cost) AS total_cost,
            SUM(quantity_received)             AS total_qty
       FROM purchase_order_items
      WHERE workspace_id = :workspaceId
        AND product_id = :productId
        AND quantity_received > 0`,
    { replacements: { workspaceId, productId }, transaction: t },
  );
  const row = rows?.[0];
  const qty = Number(row?.total_qty || 0);
  if (!qty) return 0;
  return round2(Number(row.total_cost) / qty);
}

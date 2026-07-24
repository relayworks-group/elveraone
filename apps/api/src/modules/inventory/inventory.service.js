import { encodeCursor, inventoryRepository } from './inventory.repository.js';

/**
 * Inventory listing with forecast.
 *
 * For each product, returns the on-hand stock (variation-aggregated when the
 * product has variations) alongside a forward-looking shortfall computed as:
 *
 *   target_stock = avg_monthly_sales * months_of_cover
 *   shortfall    = max(0, target_stock - stock_quantity)
 *
 * `avg_monthly_sales` is 0 for every product until the order module ships.
 * When it does, swap the placeholder for a 30-day order_items aggregate
 * keyed by `product_id` (and ideally `variation_id` for SKU-level forecasts).
 */
export const inventoryService = {
  async list(workspaceId, query) {
    const { q, low_stock_only, months_of_cover, cursor, limit } = query;

    const products = await inventoryRepository.listInventoryProducts(workspaceId, {
      q,
      lowStockOnly: low_stock_only,
      cursor,
      limit,
    });

    const hasMore = products.length > limit;
    const page = hasMore ? products.slice(0, limit) : products;
    const nextCursor = hasMore ? encodeCursor(page[page.length - 1]) : null;

    // Variation aggregation — only fetch for products that actually have them
    const variationParentIds = page.filter((p) => p.has_variations).map((p) => p.id);
    const variationStock = await inventoryRepository.variationStockByProduct(workspaceId, variationParentIds);

    // TODO: when the order module lands, fetch
    // SUM(order_items.quantity) WHERE created_at > NOW() - INTERVAL 30 DAY
    // grouped by product_id and average by 1 (= per-month).
    // For now, every product has zero observed sales velocity.
    const avgMonthlySalesByProductId = new Map();

    const data = page.map((p) => {
      const variationRow = variationStock.get(p.id);
      const stock = p.has_variations ? (variationRow?.totalStock ?? 0) : (p.stock_quantity ?? 0);
      const avgMonthlySales = avgMonthlySalesByProductId.get(p.id) ?? 0;
      const targetStock = avgMonthlySales * months_of_cover;
      const shortfall = Math.max(0, targetStock - stock);
      const isLowStock = p.low_stock_threshold != null && stock <= p.low_stock_threshold;

      return {
        id: p.id,
        name: p.name,
        sku: p.sku,
        image_url: p.image_url,
        category: p.category ? { id: p.category.id, name: p.category.name, slug: p.category.slug } : null,
        stock_quantity: stock,
        has_variations: !!p.has_variations,
        variation_count: variationRow?.count ?? 0,
        low_stock_threshold: p.low_stock_threshold,
        avg_monthly_sales: avgMonthlySales,
        months_of_cover,
        target_stock: Number(targetStock.toFixed(2)),
        shortfall: Number(shortfall.toFixed(2)),
        is_low_stock: isLowStock,
      };
    });

    return { data, next_cursor: nextCursor, months_of_cover };
  },
};

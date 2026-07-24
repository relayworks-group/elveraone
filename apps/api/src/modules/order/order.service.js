import { NotFoundError } from '../../lib/errors.js';
import { orderRepository, encodeCursor } from './order.repository.js';

function publicOrder(o) {
  if (!o) return null;
  const r = o.toJSON ? o.toJSON() : o;
  return {
    id: r.id,
    status: r.status,
    channel: r.channel,
    contact_email: r.contact_email,
    contact_name: r.contact_name,
    contact_phone: r.contact_phone,
    shipping_address: r.shipping_address,
    subtotal: Number(r.subtotal),
    discount_amount: Number(r.discount_amount),
    shipping_amount: Number(r.shipping_amount),
    tax_amount: Number(r.tax_amount),
    total: Number(r.total),
    currency: r.currency,
    discount_code_id: r.discount_code_id,
    discount_code_snapshot: r.discount_code_snapshot,
    paid_at: r.paid_at,
    created_at: r.created_at ?? r.createdAt,
    updated_at: r.updated_at ?? r.updatedAt,
  };
}

function publicItem(it) {
  if (!it) return null;
  const r = it.toJSON ? it.toJSON() : it;
  return {
    id: r.id,
    product_id: r.product_id,
    product_name: r.product_name,
    product_sku: r.product_sku,
    image_url: r.image_url,
    qty: r.qty,
    unit_price: Number(r.unit_price),
    line_total: Number(r.line_total),
    tax_rate: r.tax_rate != null ? Number(r.tax_rate) : null,
    cost_price_snapshot: r.cost_price_snapshot != null ? Number(r.cost_price_snapshot) : null,
  };
}

export const orderService = {
  async list(workspaceId, query) {
    const limit = clampLimit(query.limit);
    const rows = await orderRepository.list(workspaceId, {
      q: query.q,
      status: query.status,
      channel: query.channel,
      cursor: query.cursor,
      limit,
    });
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const counts = await orderRepository.itemCountsForOrders(
      workspaceId,
      page.map((o) => o.id),
    );
    return {
      data: page.map((o) => {
        const c = counts.get(o.id) || { item_count: 0, unit_count: 0 };
        return { ...publicOrder(o), item_count: c.item_count, unit_count: c.unit_count };
      }),
      next_cursor: hasMore ? encodeCursor(page[page.length - 1]) : null,
    };
  },

  async getById(workspaceId, id) {
    const order = await orderRepository.findById(workspaceId, id);
    if (!order) throw new NotFoundError('Order');
    const items = await orderRepository.itemsForOrder(workspaceId, id);
    return {
      ...publicOrder(order),
      items: items.map(publicItem),
    };
  },
};

function clampLimit(raw) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return 50;
  return Math.min(Math.max(1, Math.floor(n)), 200);
}

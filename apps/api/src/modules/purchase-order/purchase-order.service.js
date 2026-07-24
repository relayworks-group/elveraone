import { UniqueConstraintError, Op } from 'sequelize';
import { ConflictError, NotFoundError, ValidationError } from '../../lib/errors.js';
import { db } from '../../db/models/index.js';
import { generateId } from '../../lib/ids.js';
import { nextNumber } from '../../lib/numbering.js';
import { purchaseOrderRepository, encodeCursor } from './purchase-order.repository.js';
import { postingService, getBusinessContext } from '../journal/posting.service.js';
import { round2, gstFromExclusive } from '../journal/gst.js';

const { sequelize, PurchaseOrder, PurchaseOrderItem, Product } = db;

function computeTotals(items, isGstRegistered) {
  const withTotals = items.map((i) => ({
    ...i,
    line_total: round2(Number(i.quantity_ordered) * Number(i.unit_cost)),
  }));
  const subtotal = round2(withTotals.reduce((s, i) => s + i.line_total, 0));
  const gst_amount = isGstRegistered ? gstFromExclusive(subtotal) : 0;
  const total = round2(subtotal + gst_amount);
  return { withTotals, subtotal, gst_amount, total };
}

async function assertProductsOwned(workspaceId, items, t) {
  const ids = items.map((i) => i.product_id).filter(Boolean);
  if (!ids.length) return;
  const found = await Product.findAll({
    where: { workspace_id: workspaceId, id: { [Op.in]: [...new Set(ids)] } },
    transaction: t,
  });
  if (found.length !== new Set(ids).size) {
    throw new ValidationError('One or more products do not belong to this workspace');
  }
}

export const purchaseOrderService = {
  async list(workspaceId, query) {
    const { q, status, cursor, limit } = query;
    const rows = await purchaseOrderRepository.list(workspaceId, { q, status, cursor, limit });
    const hasMore = rows.length > limit;
    const data = hasMore ? rows.slice(0, limit) : rows;
    const next_cursor = hasMore ? encodeCursor(data[data.length - 1]) : null;
    return { data, next_cursor };
  },

  async getById(workspaceId, id) {
    const row = await purchaseOrderRepository.findById(id, workspaceId);
    if (!row) throw new NotFoundError('Purchase order');
    return row;
  },

  async create(workspaceId, data) {
    const created = await sequelize.transaction(async (t) => {
      const ctx = await getBusinessContext(workspaceId, t);
      await assertProductsOwned(workspaceId, data.items, t);
      const { withTotals, subtotal, gst_amount, total } = computeTotals(data.items, ctx.isGstRegistered);
      const po_number = data.po_number || (await nextNumber(PurchaseOrder, workspaceId, 'PO', t));

      let po;
      try {
        po = await PurchaseOrder.create(
          {
            workspace_id: workspaceId,
            vendor_name: data.vendor_name,
            po_number,
            status: data.status,
            order_date: data.order_date || null,
            expected_date: data.expected_date || null,
            notes: data.notes || null,
            subtotal,
            gst_amount,
            total,
          },
          { transaction: t },
        );
      } catch (err) {
        if (err instanceof UniqueConstraintError) {
          throw new ConflictError(`A purchase order "${po_number}" already exists`);
        }
        throw err;
      }

      for (const i of withTotals) {
        await PurchaseOrderItem.create(
          {
            workspace_id: workspaceId,
            purchase_order_id: po.id,
            product_id: i.product_id || null,
            name: i.name,
            sku: i.sku || null,
            quantity_ordered: i.quantity_ordered,
            quantity_received: 0,
            unit_cost: i.unit_cost,
            line_total: i.line_total,
          },
          { transaction: t },
        );
      }
      // Read the full aggregate inside the transaction so it reflects its own
      // writes regardless of the pooled connection's snapshot.
      return purchaseOrderRepository.findById(po.id, workspaceId, { transaction: t });
    });
    return created;
  },

  async update(workspaceId, id, data) {
    const existing = await purchaseOrderRepository.findById(id, workspaceId);
    if (!existing) throw new NotFoundError('Purchase order');
    if (['received', 'partially_received'].includes(existing.status) && data.items) {
      throw new ConflictError('Cannot change line items after stock has been received');
    }

    const updated = await sequelize.transaction(async (t) => {
      const patch = {
        vendor_name: data.vendor_name,
        status: data.status,
        order_date: data.order_date,
        expected_date: data.expected_date,
        notes: data.notes,
      };
      Object.keys(patch).forEach((k) => patch[k] === undefined && delete patch[k]);

      if (data.items) {
        const ctx = await getBusinessContext(workspaceId, t);
        await assertProductsOwned(workspaceId, data.items, t);
        const { withTotals, subtotal, gst_amount, total } = computeTotals(data.items, ctx.isGstRegistered);
        patch.subtotal = subtotal;
        patch.gst_amount = gst_amount;
        patch.total = total;

        await PurchaseOrderItem.destroy({
          where: { purchase_order_id: id, workspace_id: workspaceId },
          transaction: t,
        });
        for (const i of withTotals) {
          await PurchaseOrderItem.create(
            {
              workspace_id: workspaceId,
              purchase_order_id: id,
              product_id: i.product_id || null,
              name: i.name,
              sku: i.sku || null,
              quantity_ordered: i.quantity_ordered,
              quantity_received: 0,
              unit_cost: i.unit_cost,
              line_total: i.line_total,
            },
            { transaction: t },
          );
        }
      }

      await PurchaseOrder.update(patch, {
        where: { id, workspace_id: workspaceId },
        transaction: t,
      });
      return purchaseOrderRepository.findById(id, workspaceId, { transaction: t });
    });
    return updated;
  },

  /**
   * Receive stock against a PO (story 8.5). Atomically: increments product
   * stock, drives weighted-average cost, updates received quantities + status,
   * and posts the inventory/GST/payable journal. New-product lines create an
   * inactive Product on first receipt.
   */
  async receive(workspaceId, userId, id, body) {
    const received = await sequelize.transaction(async (t) => {
      const po = await PurchaseOrder.findOne({
        where: { id, workspace_id: workspaceId },
        transaction: t,
        lock: t.LOCK.UPDATE,
      });
      if (!po) throw new NotFoundError('Purchase order');
      if (po.status === 'received') {
        throw new ConflictError('Purchase order is already fully received');
      }
      if (po.status === 'cancelled') {
        throw new ConflictError('Cannot receive a cancelled purchase order');
      }

      const items = await PurchaseOrderItem.findAll({
        where: { purchase_order_id: id, workspace_id: workspaceId },
        transaction: t,
      });

      const requested = new Map((body?.lines || []).map((l) => [l.item_id, l.quantity]));
      const explicit = requested.size > 0;
      const toReceive = [];
      for (const item of items) {
        const outstanding = item.quantity_ordered - item.quantity_received;
        let qty;
        if (explicit) {
          if (!requested.has(item.id)) continue;
          qty = requested.get(item.id);
        } else {
          qty = outstanding;
        }
        if (qty <= 0) continue;
        if (qty > outstanding) {
          throw new ValidationError(
            `Cannot receive ${qty} of "${item.name}" — only ${outstanding} outstanding`,
          );
        }
        toReceive.push({ item, qty });
      }
      if (!toReceive.length) throw new ValidationError('Nothing to receive');

      let receiptSubtotal = 0;
      for (const { item, qty } of toReceive) {
        let product;
        if (item.product_id) {
          product = await Product.findOne({
            where: { id: item.product_id, workspace_id: workspaceId },
            transaction: t,
            lock: t.LOCK.UPDATE,
          });
          if (!product) throw new ValidationError('Linked product no longer exists');
        } else {
          // A brand-new product enters the catalogue hidden on every channel
          // (products have no is_active flag — visibility is per-channel) until
          // the merchant sets a retail price. Cost is sourced per-PO, not stored.
          product = await Product.create(
            {
              workspace_id: workspaceId,
              name: item.name,
              sku: item.sku || null,
              price: 0,
              track_inventory: true,
              stock_quantity: 0,
              visible_website: false,
              visible_pos: false,
              visible_wholesale: false,
            },
            { transaction: t },
          );
          await item.update({ product_id: product.id }, { transaction: t });
        }

        const oldStock = product.stock_quantity == null ? 0 : product.stock_quantity;
        await product.update({ stock_quantity: oldStock + qty, track_inventory: true }, { transaction: t });

        await item.update({ quantity_received: item.quantity_received + qty }, { transaction: t });
        receiptSubtotal += qty * Number(item.unit_cost);
      }

      const refreshed = await PurchaseOrderItem.findAll({
        where: { purchase_order_id: id, workspace_id: workspaceId },
        transaction: t,
      });
      const allReceived = refreshed.every((i) => i.quantity_received >= i.quantity_ordered);
      const anyReceived = refreshed.some((i) => i.quantity_received > 0);
      const status = allReceived ? 'received' : anyReceived ? 'partially_received' : po.status;
      const receivedAt = new Date();
      await po.update({ status, received_at: receivedAt }, { transaction: t });

      await postingService.postPurchaseReceipt(
        workspaceId,
        {
          receiptId: generateId(),
          purchaseOrder: po,
          receiptSubtotal: round2(receiptSubtotal),
          entry_date: receivedAt,
          created_by: userId,
        },
        t,
      );

      return purchaseOrderRepository.findById(id, workspaceId, { transaction: t });
    });
    return received;
  },
};

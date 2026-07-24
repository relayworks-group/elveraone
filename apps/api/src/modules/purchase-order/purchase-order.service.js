import { Op } from 'sequelize';
import { NotFoundError, ValidationError } from '../../lib/errors.js';
import { sequelize } from '../../db/connection.js';
import { db } from '../../db/models/index.js';
import { generateId } from '../../lib/ids.js';
import { resolveAccounts, writeJournal } from '../accounting/posting/index.js';
import { purchaseOrderRepository } from './purchase-order.repository.js';

const { PurchaseOrder, PurchaseOrderItem, Product, BusinessSettings } = db;

const GST_RATE = 0.1;
const MINTED_PREFIX = 'PO-';
const MINTED_PAD = 4;

// Lines are frozen once a PO starts receiving — the received quantities and
// posted inventory journal depend on them.
const LINE_EDITABLE = new Set(['draft', 'ordered']);

function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

function projectItem(row) {
  const r = row.toJSON ? row.toJSON() : row;
  return {
    id: r.id,
    product_id: r.product_id,
    product_name: r.product_name,
    sku: r.sku,
    quantity: r.quantity,
    received_qty: r.received_qty,
    unit_cost: Number(r.unit_cost),
    line_total: Number(r.line_total),
  };
}

function project(po, items) {
  const r = po.toJSON ? po.toJSON() : po;
  return {
    id: r.id,
    workspace_id: r.workspace_id,
    po_number: r.po_number,
    supplier_name: r.supplier_name,
    status: r.status,
    order_date: r.order_date,
    expected_date: r.expected_date,
    subtotal: Number(r.subtotal),
    tax_total: Number(r.tax_total),
    total: Number(r.total),
    currency: r.currency,
    notes: r.notes,
    received_at: r.received_at,
    created_at: r.created_at ?? r.createdAt,
    updated_at: r.updated_at ?? r.updatedAt,
    items: items ? items.map(projectItem) : undefined,
  };
}

async function mintNumber(workspaceId) {
  const highest = await purchaseOrderRepository.findHighestNumber(workspaceId, MINTED_PREFIX);
  let next = 1;
  if (highest) {
    const n = parseInt(highest.slice(MINTED_PREFIX.length), 10);
    if (Number.isFinite(n)) next = n + 1;
  }
  return `${MINTED_PREFIX}${String(next).padStart(MINTED_PAD, '0')}`;
}

function computeTotals(lines, gstRegistered) {
  const subtotal = round2(lines.reduce((s, l) => s + Number(l.unit_cost) * Number(l.quantity), 0));
  const tax_total = gstRegistered ? round2(subtotal * GST_RATE) : 0;
  return { subtotal, tax_total, total: round2(subtotal + tax_total) };
}

// Turn request lines into persisted item rows, creating a new inactive product
// for any line that doesn't reference an existing one. Runs inside the caller's
// transaction so a bad line rolls the new products back too.
async function resolveLines(workspaceId, lines, transaction) {
  // Validate every referenced product belongs to this workspace up-front.
  const productIds = lines.map((l) => l.product_id).filter(Boolean);
  const products = productIds.length
    ? await Product.findAll({
        where: { workspace_id: workspaceId, id: { [Op.in]: productIds } },
        transaction,
      })
    : [];
  const productById = new Map(products.map((p) => [p.id, p]));
  const missing = productIds.filter((id) => !productById.has(id));
  if (missing.length) {
    throw new ValidationError('One or more lines reference a product not in this workspace', {
      product_ids: missing,
    });
  }

  const items = [];
  for (const l of lines) {
    let productId = l.product_id || null;
    let name = l.name;
    let sku = l.sku || null;

    if (productId) {
      const p = productById.get(productId);
      name = p.name;
      sku = sku || p.sku || null;
    } else {
      // Introduce a new, inactive product the PO is bringing in. It's
      // stock-tracked and hidden from every channel until the operator
      // prices and publishes it.
      const created = await Product.create(
        {
          workspace_id: workspaceId,
          name: l.name,
          sku: l.sku || null,
          price: 0,
          track_inventory: true,
          stock_quantity: 0,
          visible_website: false,
          visible_pos: false,
          visible_wholesale: false,
        },
        { transaction },
      );
      productId = created.id;
    }

    items.push({
      workspace_id: workspaceId,
      product_id: productId,
      product_name: name,
      sku,
      quantity: Number(l.quantity),
      received_qty: 0,
      unit_cost: Number(l.unit_cost),
      line_total: round2(Number(l.unit_cost) * Number(l.quantity)),
    });
  }
  return items;
}

export const purchaseOrderService = {
  async list(workspaceId, query) {
    const { rows, nextCursor } = await purchaseOrderRepository.list(workspaceId, query);
    return { data: rows.map((po) => project(po)), next_cursor: nextCursor };
  },

  async getById(workspaceId, id) {
    const po = await purchaseOrderRepository.findById(id, workspaceId);
    if (!po) throw new NotFoundError('Purchase order');
    const items = await purchaseOrderRepository.findItems(id, workspaceId);
    return project(po, items);
  },

  async create(workspaceId, data, ctx = {}) {
    const settings = await BusinessSettings.findOne({ where: { workspace_id: workspaceId } });
    const gstRegistered = settings?.is_gst_registered !== false;
    const poNumber = await mintNumber(workspaceId);

    const po = await sequelize.transaction(async (t) => {
      const items = await resolveLines(workspaceId, data.lines, t);
      const totals = computeTotals(items, gstRegistered);
      const created = await PurchaseOrder.create(
        {
          workspace_id: workspaceId,
          po_number: poNumber,
          supplier_name: String(data.supplier_name).trim(),
          status: data.status || 'draft',
          order_date: data.order_date,
          expected_date: data.expected_date || null,
          notes: data.notes || null,
          currency: 'AUD',
          ...totals,
          created_by_user_id: ctx.userId || null,
        },
        { transaction: t },
      );
      await PurchaseOrderItem.bulkCreate(
        items.map((it) => ({ ...it, purchase_order_id: created.id })),
        { transaction: t, individualHooks: true },
      );
      return created;
    });

    return this.getById(workspaceId, po.id);
  },

  async update(workspaceId, id, data) {
    const existing = await purchaseOrderRepository.findById(id, workspaceId);
    if (!existing) throw new NotFoundError('Purchase order');
    if (existing.status === 'received' || existing.status === 'cancelled') {
      throw new ValidationError(`A ${existing.status} purchase order can no longer be edited`);
    }

    const settings = await BusinessSettings.findOne({ where: { workspace_id: workspaceId } });
    const gstRegistered = settings?.is_gst_registered !== false;

    await sequelize.transaction(async (t) => {
      const header = {};
      if (data.supplier_name !== undefined) header.supplier_name = String(data.supplier_name).trim();
      if (data.order_date !== undefined) header.order_date = data.order_date;
      if (data.expected_date !== undefined) header.expected_date = data.expected_date || null;
      if (data.notes !== undefined) header.notes = data.notes || null;
      if (data.status !== undefined) header.status = data.status;

      if (data.lines !== undefined) {
        if (!LINE_EDITABLE.has(existing.status)) {
          throw new ValidationError('Lines cannot be changed once the PO has started receiving');
        }
        // Replace the whole line set. Products introduced by removed lines
        // are left in place (they may already be referenced elsewhere).
        await PurchaseOrderItem.destroy({
          where: { purchase_order_id: id, workspace_id: workspaceId },
          transaction: t,
        });
        const items = await resolveLines(workspaceId, data.lines, t);
        await PurchaseOrderItem.bulkCreate(
          items.map((it) => ({ ...it, purchase_order_id: id })),
          { transaction: t, individualHooks: true },
        );
        Object.assign(header, computeTotals(items, gstRegistered));
      }

      await existing.update(header, { transaction: t });
    });

    return this.getById(workspaceId, id);
  },

  async remove(workspaceId, id) {
    const existing = await purchaseOrderRepository.findById(id, workspaceId);
    if (!existing) throw new NotFoundError('Purchase order');
    if (existing.status === 'received' || existing.status === 'partial') {
      throw new ValidationError('A purchase order with received stock cannot be deleted');
    }
    await existing.destroy();
    return { id, deleted: true };
  },

  /**
   * Receive stock against a PO (Jira 8.5). Atomically increments each received
   * product's stock, updates its weighted-average cost, advances the line's
   * received quantity, and posts the goods-receipt journal:
   *   DR Inventory       ex-GST cost received
   *   DR GST Paid        input GST (when registered)
   *   CR Accounts Payable  total inclusive (owed to the supplier)
   *
   * `body.lines` receives specific quantities per line; omit to receive every
   * outstanding unit. Over-receiving a line (beyond its outstanding qty) is
   * rejected, which also bounds an accidental double-submit.
   */
  async receive(workspaceId, id, body, ctx = {}) {
    const po = await purchaseOrderRepository.findById(id, workspaceId);
    if (!po) throw new NotFoundError('Purchase order');
    if (po.status === 'received') throw new ValidationError('Purchase order is already fully received');
    if (po.status === 'cancelled') throw new ValidationError('A cancelled purchase order cannot be received');

    const items = await purchaseOrderRepository.findItems(id, workspaceId);
    const byId = new Map(items.map((it) => [it.id, it]));

    // Build the receive plan: item_id → quantity to receive this call.
    const plan = new Map();
    if (body.lines && body.lines.length) {
      for (const l of body.lines) {
        const it = byId.get(l.item_id);
        if (!it) throw new ValidationError('A receive line references an item not on this purchase order');
        const outstanding = it.quantity - it.received_qty;
        if (l.quantity > outstanding) {
          throw new ValidationError(
            `Cannot receive ${l.quantity} of "${it.product_name}" — only ${outstanding} outstanding`,
          );
        }
        plan.set(it.id, (plan.get(it.id) || 0) + l.quantity);
      }
    } else {
      for (const it of items) {
        const outstanding = it.quantity - it.received_qty;
        if (outstanding > 0) plan.set(it.id, outstanding);
      }
    }
    const totalReceiving = [...plan.values()].reduce((s, q) => s + q, 0);
    if (totalReceiving === 0) throw new ValidationError('Nothing to receive on this purchase order');

    const settings = await BusinessSettings.findOne({ where: { workspace_id: workspaceId } });
    const gstRegistered = settings?.is_gst_registered !== false;
    const today = new Date().toISOString().slice(0, 10);

    await sequelize.transaction(async (t) => {
      let inventoryValue = 0; // ex-GST cost of goods received this call

      for (const [itemId, qty] of plan) {
        const it = byId.get(itemId);
        inventoryValue = round2(inventoryValue + Number(it.unit_cost) * qty);

        if (it.product_id) {
          // Lock the product row so the stock + moving-average update is safe
          // under concurrent receipts/sales.
          const product = await Product.findOne({
            where: { id: it.product_id, workspace_id: workspaceId },
            transaction: t,
            lock: t.LOCK.UPDATE,
          });
          if (product) {
            const oldQty = Number(product.stock_quantity) || 0;
            const oldAvg = product.average_cost != null ? Number(product.average_cost) : 0;
            const newQty = oldQty + qty;
            const newAvg =
              oldQty > 0
                ? round2((oldQty * oldAvg + qty * Number(it.unit_cost)) / newQty)
                : round2(Number(it.unit_cost));
            await product.update(
              { stock_quantity: newQty, average_cost: newAvg, track_inventory: true },
              { transaction: t },
            );
          }
        }

        await PurchaseOrderItem.update(
          { received_qty: it.received_qty + qty },
          { where: { id: it.id, workspace_id: workspaceId }, transaction: t },
        );
      }

      // Goods-receipt journal. A fresh source id per receipt keeps partial
      // receipts as distinct journals (the PO can be received many times).
      const acc = await resolveAccounts(workspaceId, ['inventory', 'gst_paid', 'accounts_payable'], {
        transaction: t,
      });
      const gst = gstRegistered ? round2(inventoryValue * GST_RATE) : 0;
      const lines = [
        {
          account_id: acc.inventory.id,
          debit: inventoryValue,
          description: `Inventory received — ${po.po_number}`,
        },
      ];
      if (gst > 0) {
        lines.push({ account_id: acc.gst_paid.id, debit: gst, description: 'GST 10% input credit' });
      }
      lines.push({
        account_id: acc.accounts_payable.id,
        credit: round2(inventoryValue + gst),
        description: `Payable — ${po.supplier_name}`,
      });
      await writeJournal(
        workspaceId,
        {
          date: today,
          memo: `Goods received — ${po.po_number}`,
          sourceType: 'inventory_adjustment',
          sourceId: generateId(),
          lines,
          userId: ctx.userId,
        },
        { transaction: t },
      );

      // Advance PO status: fully received when every line is complete.
      const fullyReceived = items.every((it) => it.received_qty + (plan.get(it.id) || 0) >= it.quantity);
      await po.update(
        {
          status: fullyReceived ? 'received' : 'partial',
          received_at: fullyReceived ? new Date() : po.received_at,
        },
        { transaction: t },
      );
    });

    return this.getById(workspaceId, id);
  },
};

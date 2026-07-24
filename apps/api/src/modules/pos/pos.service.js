import { Op } from 'sequelize';
import { AppError, ValidationError } from '../../lib/errors.js';
import { db } from '../../db/models/index.js';
import { nextNumber } from '../../lib/numbering.js';
import { postingService, getBusinessContext } from '../journal/posting.service.js';
import { weightedAverageCost } from '../purchase-order/costing.js';
import { round2, gstFromInclusive } from '../journal/gst.js';

const { sequelize, Product, Order, OrderItem, Invoice, InvoiceItem } = db;

export const posService = {
  /**
   * Ring up a POS sale (story 8.1). One atomic transaction creates the paid
   * Order + Invoice, decrements tracked stock, and posts the sale journal.
   * Totals are computed server-side; any client-sent totals are ignored.
   */
  async createSale(workspaceId, userId, data) {
    const result = await sequelize.transaction(async (t) => {
      const ctx = await getBusinessContext(workspaceId, t);

      const productIds = [...new Set(data.items.map((i) => i.product_id))];
      const products = await Product.findAll({
        where: { workspace_id: workspaceId, id: { [Op.in]: productIds } },
        transaction: t,
        lock: t.LOCK.UPDATE,
      });
      const productById = new Map(products.map((p) => [p.id, p]));

      // Resolve each line against the server's product data. Cost of goods is
      // the product's weighted-average purchase cost, sourced per-PO. Queries run
      // sequentially — concurrent queries on one Sequelize transaction are unsafe.
      const lines = [];
      for (const item of data.items) {
        const product = productById.get(item.product_id);
        if (!product) throw new ValidationError(`Product ${item.product_id} not found`);
        const basePrice = product.sale_price != null ? Number(product.sale_price) : Number(product.price);
        const unitPrice = item.unit_price != null ? round2(item.unit_price) : round2(basePrice);
        const lineTotal = round2(unitPrice * item.quantity);
        const unitCost = await weightedAverageCost(workspaceId, product.id, t);
        lines.push({ item, product, unitPrice, lineTotal, unitCost });
      }

      const gross = round2(lines.reduce((s, l) => s + l.lineTotal, 0));
      const discount = round2(Math.min(Number(data.discount_amount || 0), gross));
      const total = round2(gross - discount);
      const gst = ctx.isGstRegistered ? gstFromInclusive(total) : 0;
      const subtotal = round2(total - gst);
      const costOfGoods = round2(lines.reduce((s, l) => s + l.unitCost * l.item.quantity, 0));

      const now = new Date();
      const orderNumber = await nextNumber(Order, workspaceId, 'POS', t);
      const order = await Order.create(
        {
          workspace_id: workspaceId,
          customer_id: data.customer_id || null,
          order_number: orderNumber,
          channel: 'pos',
          status: 'paid',
          subtotal,
          gst_amount: gst,
          shipping_amount: 0,
          discount_amount: discount,
          total,
          currency: 'AUD',
          payment_method: data.payment_method,
          paid_at: now,
          notes: data.note || null,
        },
        { transaction: t },
      );

      for (const l of lines) {
        await OrderItem.create(
          {
            workspace_id: workspaceId,
            order_id: order.id,
            product_id: l.product.id,
            variation_id: l.item.variation_id || null,
            name: l.product.name,
            sku: l.product.sku || null,
            quantity: l.item.quantity,
            unit_price: l.unitPrice,
            line_total: l.lineTotal,
            gst_status: 'taxable',
          },
          { transaction: t },
        );

        // Decrement tracked stock; block oversell of tracked items.
        if (l.product.track_inventory && l.product.stock_quantity != null) {
          if (l.product.stock_quantity < l.item.quantity) {
            throw new AppError(
              `Insufficient stock for "${l.product.name}" (${l.product.stock_quantity} available)`,
              422,
              'insufficient_stock',
            );
          }
          await l.product.update(
            { stock_quantity: l.product.stock_quantity - l.item.quantity },
            { transaction: t },
          );
        }
      }

      // Mirror the order into a paid invoice.
      const invoiceNumber = await nextNumber(Invoice, workspaceId, 'INV', t);
      const invoice = await Invoice.create(
        {
          workspace_id: workspaceId,
          customer_id: data.customer_id || null,
          order_id: order.id,
          invoice_number: invoiceNumber,
          status: 'paid',
          issue_date: now,
          due_date: now,
          subtotal,
          gst_amount: gst,
          total,
          amount_paid: total,
          currency: 'AUD',
          paid_at: now,
        },
        { transaction: t },
      );
      for (const l of lines) {
        await InvoiceItem.create(
          {
            workspace_id: workspaceId,
            invoice_id: invoice.id,
            product_id: l.product.id,
            description: l.product.name,
            quantity: l.item.quantity,
            unit_price: l.unitPrice,
            line_total: l.lineTotal,
            gst_status: 'taxable',
          },
          { transaction: t },
        );
      }

      await postingService.postSale(
        workspaceId,
        { order, costOfGoods, entry_date: now, created_by: userId },
        t,
      );

      // Read the full order + invoice inside the transaction so the response
      // reflects its own writes without a racy read-after-commit.
      const fullOrder = await Order.findOne({
        where: { id: order.id, workspace_id: workspaceId },
        include: [{ model: OrderItem, as: 'items' }],
        transaction: t,
      });
      const fullInvoice = await Invoice.findOne({
        where: { id: invoice.id, workspace_id: workspaceId },
        include: [{ model: InvoiceItem, as: 'items' }],
        transaction: t,
      });
      return { order: fullOrder, invoice: fullInvoice };
    });

    return result;
  },
};

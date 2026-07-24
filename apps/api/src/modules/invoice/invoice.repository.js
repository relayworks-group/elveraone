import { Op } from 'sequelize';
import { db } from '../../db/models/index.js';

const { Invoice, InvoiceItem } = db;

// Cursor format mirrors the product repository: <ms-since-epoch>_<ulid>.
// We never expose raw timestamps to clients — opaque tokens stay opaque.
export function encodeCursor(row) {
  return `${new Date(row.created_at).getTime()}_${row.id}`;
}
function decodeCursor(cursor) {
  if (!cursor) return [null, null];
  const [ms, id] = cursor.split('_');
  const n = Number(ms);
  if (!Number.isFinite(n) || !id) return [null, null];
  return [n, id];
}

export const invoiceRepository = {
  async findById(id, workspaceId) {
    return Invoice.findOne({
      where: { id, workspace_id: workspaceId },
      include: [
        {
          model: InvoiceItem,
          as: 'items',
          required: false,
          separate: true,
          order: [['position', 'ASC']],
        },
      ],
    });
  },

  async findByNumber(workspaceId, invoiceNumber) {
    return Invoice.findOne({
      where: { workspace_id: workspaceId, invoice_number: invoiceNumber },
    });
  },

  // Cursor-paginated list. Filters intentionally narrow:
  //   - q: prefix / substring match on invoice_number OR customer_name
  //   - status: exact match
  //   - customer: exact match (full name) — the filter row in the UI
  //   - issue_from / issue_to + due_from / due_to: ranges on date
  async list(
    workspaceId,
    { q, status, customer, issue_from, issue_to, due_from, due_to, cursor, limit = 50 },
  ) {
    const where = { workspace_id: workspaceId };
    const and = [];

    if (status) where.status = status;
    if (customer) where.customer_name = customer;
    if (q) {
      where[Op.or] = [
        { invoice_number: { [Op.like]: `%${q}%` } },
        { customer_name: { [Op.like]: `%${q}%` } },
      ];
    }
    if (issue_from) and.push({ issue_date: { [Op.gte]: issue_from } });
    if (issue_to) and.push({ issue_date: { [Op.lte]: issue_to } });
    if (due_from) and.push({ due_date: { [Op.gte]: due_from } });
    if (due_to) and.push({ due_date: { [Op.lte]: due_to } });

    if (cursor) {
      const [ms, lastId] = decodeCursor(cursor);
      if (ms && lastId) {
        and.push({
          [Op.or]: [
            { created_at: { [Op.lt]: new Date(ms) } },
            { [Op.and]: [{ created_at: new Date(ms) }, { id: { [Op.lt]: lastId } }] },
          ],
        });
      }
    }
    if (and.length) where[Op.and] = and;

    const rows = await Invoice.findAll({
      where,
      order: [
        ['created_at', 'DESC'],
        ['id', 'DESC'],
      ],
      limit: limit + 1,
      include: [
        {
          model: InvoiceItem,
          as: 'items',
          required: false,
          separate: true,
          order: [['position', 'ASC']],
        },
      ],
    });
    const hasMore = rows.length > limit;
    const sliced = hasMore ? rows.slice(0, limit) : rows;
    return {
      rows: sliced,
      nextCursor: hasMore ? encodeCursor(sliced[sliced.length - 1]) : null,
    };
  },

  // Highest invoice_number that matches the `INV-NNNN` minted pattern.
  // We only consider rows the server itself minted — a workspace using
  // a custom format (`2026-08-001`) won't get auto-incremented from a
  // human-entered number.
  async findHighestMintedNumber(workspaceId, prefix) {
    const row = await Invoice.findOne({
      where: { workspace_id: workspaceId, invoice_number: { [Op.like]: `${prefix}%` } },
      order: [['invoice_number', 'DESC']],
      paranoid: false, // include soft-deleted so we don't reuse a number
    });
    return row?.invoice_number || null;
  },
};

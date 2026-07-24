import { Op } from 'sequelize';
import { NotFoundError, ValidationError } from '../../lib/errors.js';
import { sequelize } from '../../db/connection.js';
import { db } from '../../db/models/index.js';
import { resolveAccounts, writeJournal } from '../accounting/posting/index.js';

const { SuperContribution } = db;

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

function encodeCursor(row) {
  return `${new Date(row.created_at).getTime()}_${row.id}`;
}
function decodeCursor(cursor) {
  if (!cursor) return [null, null];
  const [ms, id] = cursor.split('_');
  const n = Number(ms);
  if (!Number.isFinite(n) || !id) return [null, null];
  return [n, id];
}

function project(row) {
  const r = row.toJSON ? row.toJSON() : row;
  return {
    id: r.id,
    workspace_id: r.workspace_id,
    fund_name: r.fund_name,
    quarter: r.quarter,
    amount: Number(r.amount),
    due_date: r.due_date,
    status: r.status,
    paid_date: r.paid_date,
    notes: r.notes,
    created_at: r.created_at ?? r.createdAt,
    updated_at: r.updated_at ?? r.updatedAt,
  };
}

export const superContributionService = {
  async list(workspaceId, { status, cursor, limit = 50 } = {}) {
    const where = { workspace_id: workspaceId };
    const and = [];
    if (status) where.status = status;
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

    const rows = await SuperContribution.findAll({
      where,
      order: [
        ['created_at', 'DESC'],
        ['id', 'DESC'],
      ],
      limit: limit + 1,
    });
    const hasMore = rows.length > limit;
    const sliced = hasMore ? rows.slice(0, limit) : rows;
    return {
      data: sliced.map(project),
      next_cursor: hasMore ? encodeCursor(sliced[sliced.length - 1]) : null,
    };
  },

  async create(workspaceId, data, ctx = {}) {
    const row = await SuperContribution.create({
      workspace_id: workspaceId,
      fund_name: String(data.fund_name).trim(),
      quarter: data.quarter?.trim() || null,
      amount: data.amount,
      due_date: data.due_date || null,
      status: 'accrued',
      notes: data.notes || null,
      created_by_user_id: ctx.userId || null,
    });
    return project(row);
  },

  /**
   * Mark a super contribution paid (Jira 9.5): settle the accrued super to the
   * fund. DR Super Payable / CR Cash at Bank. Idempotent on
   * (workspace, 'super_payment', contribution.id).
   */
  async markPaid(workspaceId, id, data = {}, ctx = {}) {
    const row = await SuperContribution.findOne({ where: { id, workspace_id: workspaceId } });
    if (!row) throw new NotFoundError('Super contribution');
    if (row.status === 'paid') throw new ValidationError('Super contribution is already paid');
    const amount = round2(Number(row.amount));

    await sequelize.transaction(async (t) => {
      const acc = await resolveAccounts(workspaceId, ['super_payable', 'cash_at_bank'], { transaction: t });
      await writeJournal(
        workspaceId,
        {
          date: data.paid_date || new Date().toISOString().slice(0, 10),
          memo: `Super paid — ${row.fund_name}${row.quarter ? ` ${row.quarter}` : ''}`,
          sourceType: 'super_payment',
          sourceId: row.id,
          lines: [
            { account_id: acc.super_payable.id, debit: amount, description: 'Settle super payable' },
            { account_id: acc.cash_at_bank.id, credit: amount, description: 'Super paid to fund' },
          ],
          userId: ctx.userId,
        },
        { transaction: t },
      );
      await row.update(
        { status: 'paid', paid_date: data.paid_date || new Date().toISOString().slice(0, 10) },
        { transaction: t },
      );
    });

    return project(await SuperContribution.findByPk(id));
  },
};

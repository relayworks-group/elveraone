import { Op } from 'sequelize';
import { NotFoundError, ValidationError } from '../../lib/errors.js';
import { sequelize } from '../../db/connection.js';
import { db } from '../../db/models/index.js';
import { calcLine } from './payroll-tax.js';
import { resolveAccounts, writeJournal } from '../accounting/posting/index.js';
import { payrunRepository } from './payrun.repository.js';

const { Payrun, PayrunItem, StaffMember } = db;

const MINTED_PREFIX = 'PAY-';
const MINTED_PAD = 4;

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

// Leave entitlements (National Employment Standards): 4 weeks annual + 2 weeks
// personal/carer's leave per year, accrued pro-rata against ordinary hours.
const ANNUAL_LEAVE_WEEKS = 4;
const SICK_LEAVE_WEEKS = 2;
const STANDARD_WEEK_HOURS = 38;

function weeksInFrequency(freq) {
  if (freq === 'weekly') return 1;
  if (freq === 'monthly') return 52 / 12;
  return 2; // fortnightly
}

// Ordinary hours a period represents: the item's hours if set, else the staff
// member's standard hours, else a full-time default for the frequency.
function ordinaryHoursFor(staff, item, freq) {
  if (item.hours != null) return Number(item.hours);
  if (staff.standard_hours != null) return Number(staff.standard_hours);
  return STANDARD_WEEK_HOURS * weeksInFrequency(freq);
}

function projectItem(row) {
  const r = row.toJSON ? row.toJSON() : row;
  return {
    id: r.id,
    staff_id: r.staff_id,
    staff_name: r.staff_name,
    hours: r.hours != null ? Number(r.hours) : null,
    gross: Number(r.gross),
    tax: Number(r.tax),
    super: Number(r.super_amount),
    net: Number(r.net),
  };
}

function project(payrun, items) {
  const r = payrun.toJSON ? payrun.toJSON() : payrun;
  return {
    id: r.id,
    workspace_id: r.workspace_id,
    pay_number: r.pay_number,
    period_start: r.period_start,
    period_end: r.period_end,
    payment_date: r.payment_date,
    pay_frequency: r.pay_frequency,
    status: r.status,
    gross_total: Number(r.gross_total),
    tax_total: Number(r.tax_total),
    super_total: Number(r.super_total),
    net_total: Number(r.net_total),
    notes: r.notes,
    stp_status: r.stp_status,
    stp_lodged_at: r.stp_lodged_at,
    processed_at: r.processed_at,
    paid_at: r.paid_at,
    created_at: r.created_at ?? r.createdAt,
    updated_at: r.updated_at ?? r.updatedAt,
    items: items ? items.map(projectItem) : undefined,
  };
}

async function mintNumber(workspaceId) {
  const highest = await payrunRepository.findHighestNumber(workspaceId, MINTED_PREFIX);
  let next = 1;
  if (highest) {
    const n = parseInt(highest.slice(MINTED_PREFIX.length), 10);
    if (Number.isFinite(n)) next = n + 1;
  }
  return `${MINTED_PREFIX}${String(next).padStart(MINTED_PAD, '0')}`;
}

// Resolve request lines to computed item rows: load each staff member, derive
// gross/tax/super/net for the pay frequency. Staff must belong to the workspace.
async function buildItems(workspaceId, frequency, lines) {
  const staffIds = lines.map((l) => l.staff_id);
  const staff = await StaffMember.findAll({
    where: { workspace_id: workspaceId, id: { [Op.in]: staffIds } },
  });
  const byId = new Map(staff.map((s) => [s.id, s]));
  const missing = staffIds.filter((id) => !byId.has(id));
  if (missing.length) {
    throw new ValidationError('One or more lines reference a staff member not in this workspace', {
      staff_ids: missing,
    });
  }

  return lines.map((l) => {
    const s = byId.get(l.staff_id);
    // The payrun's frequency governs the calc, not each staff member's default.
    const calc = calcLine({ ...s.toJSON(), pay_frequency: frequency }, { hours: l.hours, gross: l.gross });
    return {
      workspace_id: workspaceId,
      staff_id: s.id,
      staff_name: s.name,
      hours: l.hours != null ? Number(l.hours) : null,
      gross: calc.gross,
      tax: calc.tax,
      super_amount: calc.super,
      net: calc.net,
    };
  });
}

function totals(items) {
  const gross_total = round2(items.reduce((a, i) => a + i.gross, 0));
  const tax_total = round2(items.reduce((a, i) => a + i.tax, 0));
  return {
    gross_total,
    tax_total,
    super_total: round2(items.reduce((a, i) => a + i.super_amount, 0)),
    // Derived at the total level so the process journal always balances
    // (per-line rounded nets can drift a cent from gross − tax).
    net_total: round2(gross_total - tax_total),
  };
}

export const payrunService = {
  async list(workspaceId, query) {
    const { rows, nextCursor } = await payrunRepository.list(workspaceId, query);
    return { data: rows.map((p) => project(p)), next_cursor: nextCursor };
  },

  async getById(workspaceId, id) {
    const payrun = await payrunRepository.findById(id, workspaceId);
    if (!payrun) throw new NotFoundError('Pay run');
    const items = await payrunRepository.findItems(id, workspaceId);
    return project(payrun, items);
  },

  async create(workspaceId, data, ctx = {}) {
    const frequency = data.pay_frequency || 'fortnightly';
    const payNumber = await mintNumber(workspaceId);

    const payrun = await sequelize.transaction(async (t) => {
      const items = await buildItems(workspaceId, frequency, data.lines);
      const created = await Payrun.create(
        {
          workspace_id: workspaceId,
          pay_number: payNumber,
          period_start: data.period_start,
          period_end: data.period_end,
          payment_date: data.payment_date,
          pay_frequency: frequency,
          status: 'draft',
          ...totals(items),
          notes: data.notes || null,
          created_by_user_id: ctx.userId || null,
        },
        { transaction: t },
      );
      await PayrunItem.bulkCreate(
        items.map((it) => ({ ...it, payrun_id: created.id })),
        { transaction: t, individualHooks: true },
      );
      return created;
    });

    return this.getById(workspaceId, payrun.id);
  },

  async update(workspaceId, id, data) {
    const existing = await payrunRepository.findById(id, workspaceId);
    if (!existing) throw new NotFoundError('Pay run');
    if (existing.status !== 'draft') {
      throw new ValidationError(`A ${existing.status} pay run can no longer be edited`);
    }
    const frequency = data.pay_frequency || existing.pay_frequency;

    await sequelize.transaction(async (t) => {
      const header = {};
      if (data.period_start !== undefined) header.period_start = data.period_start;
      if (data.period_end !== undefined) header.period_end = data.period_end;
      if (data.payment_date !== undefined) header.payment_date = data.payment_date;
      if (data.pay_frequency !== undefined) header.pay_frequency = data.pay_frequency;
      if (data.notes !== undefined) header.notes = data.notes || null;

      if (data.lines !== undefined) {
        await PayrunItem.destroy({ where: { payrun_id: id, workspace_id: workspaceId }, transaction: t });
        const items = await buildItems(workspaceId, frequency, data.lines);
        await PayrunItem.bulkCreate(
          items.map((it) => ({ ...it, payrun_id: id })),
          { transaction: t, individualHooks: true },
        );
        Object.assign(header, totals(items));
      }
      await existing.update(header, { transaction: t });
    });

    return this.getById(workspaceId, id);
  },

  /**
   * Process a draft pay run (Jira 9.3): re-derive each line from the current
   * staff record, then post the payroll journal:
   *   DR Wages & Salaries        gross
   *   DR Superannuation Expense  super
   *   CR PAYG Withholding Payable  tax
   *   CR Superannuation Payable    super
   *   CR Wages Payable             net  (owed to staff until marked paid)
   * Idempotent on (workspace, 'payroll', payrun.id).
   */
  async process(workspaceId, id, ctx = {}) {
    const payrun = await payrunRepository.findById(id, workspaceId);
    if (!payrun) throw new NotFoundError('Pay run');
    if (payrun.status !== 'draft') {
      throw new ValidationError(`Only a draft pay run can be processed (this one is ${payrun.status})`);
    }
    const items = await payrunRepository.findItems(id, workspaceId);
    if (items.length === 0) throw new ValidationError('A pay run needs at least one line to process');

    await sequelize.transaction(async (t) => {
      // Re-derive from current staff so a mid-draft pay change is reflected.
      const staffIds = items.map((i) => i.staff_id).filter(Boolean);
      const staff = staffIds.length
        ? await StaffMember.findAll({
            where: { workspace_id: workspaceId, id: { [Op.in]: staffIds } },
            transaction: t,
          })
        : [];
      const byId = new Map(staff.map((s) => [s.id, s]));

      const recomputed = [];
      for (const it of items) {
        const s = it.staff_id ? byId.get(it.staff_id) : null;
        const calc = s
          ? calcLine({ ...s.toJSON(), pay_frequency: payrun.pay_frequency }, { hours: it.hours })
          : {
              gross: Number(it.gross),
              tax: Number(it.tax),
              super: Number(it.super_amount),
              net: Number(it.net),
            };
        await it.update(
          { gross: calc.gross, tax: calc.tax, super_amount: calc.super, net: calc.net },
          { transaction: t },
        );
        recomputed.push({ gross: calc.gross, tax: calc.tax, super_amount: calc.super, net: calc.net });

        // Accrue leave against the ordinary hours this period represents.
        if (s) {
          const ordHours = ordinaryHoursFor(s, it, payrun.pay_frequency);
          const annualAcc = round2((ordHours * ANNUAL_LEAVE_WEEKS) / 52);
          const sickAcc = round2((ordHours * SICK_LEAVE_WEEKS) / 52);
          await s.update(
            {
              annual_leave_balance: round2(Number(s.annual_leave_balance) + annualAcc),
              sick_leave_balance: round2(Number(s.sick_leave_balance) + sickAcc),
            },
            { transaction: t },
          );
        }
      }
      const sums = totals(recomputed);

      const acc = await resolveAccounts(
        workspaceId,
        ['wages_expense', 'super_expense', 'payg_withholding_payable', 'super_payable', 'wages_payable'],
        { transaction: t },
      );
      const lines = [
        { account_id: acc.wages_expense.id, debit: sums.gross_total, description: 'Gross wages' },
      ];
      if (sums.super_total > 0) {
        lines.push({
          account_id: acc.super_expense.id,
          debit: sums.super_total,
          description: 'Super expense',
        });
        lines.push({
          account_id: acc.super_payable.id,
          credit: sums.super_total,
          description: 'Super payable',
        });
      }
      if (sums.tax_total > 0) {
        lines.push({
          account_id: acc.payg_withholding_payable.id,
          credit: sums.tax_total,
          description: 'PAYG withheld',
        });
      }
      if (sums.net_total > 0) {
        lines.push({
          account_id: acc.wages_payable.id,
          credit: sums.net_total,
          description: 'Net wages payable',
        });
      }

      await writeJournal(
        workspaceId,
        {
          date: payrun.payment_date,
          memo: `Pay run ${payrun.pay_number}`,
          sourceType: 'payroll',
          sourceId: payrun.id,
          lines,
          userId: ctx.userId,
        },
        { transaction: t },
      );

      await payrun.update(
        { ...sums, status: 'processed', processed_at: new Date(), stp_status: 'pending' },
        { transaction: t },
      );
    });

    return this.getById(workspaceId, id);
  },

  /**
   * Mark a processed pay run paid (Jira 9.4): post the bank leg that settles the
   * net wages owed. DR Wages Payable / CR Cash at Bank. Idempotent on
   * (workspace, 'payroll_payment', payrun.id).
   */
  async markPaid(workspaceId, id, data = {}, ctx = {}) {
    const payrun = await payrunRepository.findById(id, workspaceId);
    if (!payrun) throw new NotFoundError('Pay run');
    if (payrun.status === 'paid') throw new ValidationError('Pay run is already paid');
    if (payrun.status !== 'processed') {
      throw new ValidationError('A pay run must be processed before it can be marked paid');
    }
    const net = round2(Number(payrun.net_total));

    await sequelize.transaction(async (t) => {
      const acc = await resolveAccounts(workspaceId, ['wages_payable', 'cash_at_bank'], { transaction: t });
      if (net > 0) {
        await writeJournal(
          workspaceId,
          {
            date: data.payment_date || payrun.payment_date,
            memo: `Pay run ${payrun.pay_number} — net wages paid`,
            sourceType: 'payroll_payment',
            sourceId: payrun.id,
            lines: [
              { account_id: acc.wages_payable.id, debit: net, description: 'Settle net wages' },
              { account_id: acc.cash_at_bank.id, credit: net, description: 'Net wages paid' },
            ],
            userId: ctx.userId,
          },
          { transaction: t },
        );
      }
      await payrun.update(
        {
          status: 'paid',
          paid_at: new Date(),
          payment_date: data.payment_date || payrun.payment_date,
          // Finalising a pay run lodges it with the ATO (STP). Keep an existing
          // lodgement timestamp if it was lodged earlier.
          stp_status: 'lodged',
          stp_lodged_at: payrun.stp_lodged_at || new Date(),
        },
        { transaction: t },
      );
    });

    return this.getById(workspaceId, id);
  },

  /**
   * Lodge Single Touch Payroll for a processed pay run without paying it yet.
   * Models the ATO lodgement state locally; transmission to the SBR gateway is
   * a future external integration.
   */
  async lodgeStp(workspaceId, id) {
    const payrun = await payrunRepository.findById(id, workspaceId);
    if (!payrun) throw new NotFoundError('Pay run');
    if (payrun.status === 'draft') {
      throw new ValidationError('Process the pay run before lodging STP');
    }
    if (payrun.stp_status === 'lodged') {
      throw new ValidationError('STP is already lodged for this pay run');
    }
    await payrun.update({ stp_status: 'lodged', stp_lodged_at: new Date() });
    return this.getById(workspaceId, id);
  },
};

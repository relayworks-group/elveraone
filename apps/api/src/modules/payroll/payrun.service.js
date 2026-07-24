import { NotFoundError, ValidationError, ConflictError } from '../../lib/errors.js';
import { db } from '../../db/models/index.js';
import { nextNumber } from '../../lib/numbering.js';
import { postingService } from '../journal/posting.service.js';
import { round2 } from '../journal/gst.js';
import { calculatePaygWithholding } from './tax.js';
import { calculateSuper } from './super.js';
import { PERIODS_PER_YEAR } from './payg-tables.js';
import { staffRepository } from './staff.repository.js';
import { payrunRepository, encodeCursor } from './payrun.repository.js';

const { sequelize, Payrun, PayrunItem, SuperContribution } = db;

/** Gross pay for one line from the staff member's pay basis and hours. */
function computeGross(staff, hours, override, payFrequency) {
  if (override != null) return round2(override);
  if (staff.pay_basis === 'hourly') {
    return round2(Number(hours || 0) * Number(staff.pay_rate));
  }
  // Salary: pay_rate is the annual salary; divide across the period.
  const periods = PERIODS_PER_YEAR[payFrequency] || PERIODS_PER_YEAR.fortnightly;
  return round2(Number(staff.pay_rate) / periods);
}

/** Australian financial-year label ("2026-27") for a given date. */
function financialYearOf(date) {
  const d = new Date(date);
  const y = d.getUTCFullYear();
  const startYear = d.getUTCMonth() + 1 >= 7 ? y : y - 1; // FY starts 1 July
  return `${startYear}-${String((startYear + 1) % 100).padStart(2, '0')}`;
}

/** Super quarter label ("2026-Q1", Q1 = Jul–Sep) for a given date. */
function superQuarterOf(date) {
  const d = new Date(date);
  const m = d.getUTCMonth() + 1;
  const y = d.getUTCFullYear();
  if (m >= 7) return `${y}-Q${m <= 9 ? 1 : 2}`;
  return `${y - 1}-Q${m <= 3 ? 3 : 4}`;
}

export const payrunService = {
  async list(workspaceId, query) {
    const { status, from, to, cursor, limit } = query;
    const rows = await payrunRepository.list(workspaceId, { status, from, to, cursor, limit });
    const hasMore = rows.length > limit;
    const data = hasMore ? rows.slice(0, limit) : rows;
    const next_cursor = hasMore ? encodeCursor(data[data.length - 1]) : null;
    return { data, next_cursor };
  },

  async getById(workspaceId, id) {
    const row = await payrunRepository.findById(id, workspaceId);
    if (!row) throw new NotFoundError('Pay run');
    return row;
  },

  /** Create a draft pay run with one line per requested (or active) staff member. */
  async create(workspaceId, userId, data) {
    return sequelize.transaction(async (t) => {
      if (new Date(data.period_end) < new Date(data.period_start)) {
        throw new ValidationError('period_end cannot be before period_start');
      }

      // Resolve the staff members the lines refer to.
      let lines;
      if (data.items && data.items.length) {
        lines = [];
        for (const item of data.items) {
          const staff = await staffRepository.findById(item.staff_member_id, workspaceId, t);
          if (!staff) throw new ValidationError(`Unknown staff member ${item.staff_member_id}`);
          lines.push({ staff, hours: item.hours, gross: item.gross, notes: item.notes });
        }
      } else {
        const active = await staffRepository.listActive(workspaceId, t);
        lines = active.map((staff) => ({ staff, hours: staff.standard_hours }));
      }

      const payrun = await Payrun.create(
        {
          workspace_id: workspaceId,
          payrun_number: await nextNumber(Payrun, workspaceId, 'PR', t),
          period_start: data.period_start,
          period_end: data.period_end,
          payment_date: data.payment_date,
          pay_frequency: data.pay_frequency,
          status: 'draft',
          created_by: userId,
        },
        { transaction: t },
      );

      for (const line of lines) {
        const hours = line.hours != null ? line.hours : line.staff.standard_hours;
        const gross = computeGross(line.staff, hours, line.gross, data.pay_frequency);
        await PayrunItem.create(
          {
            workspace_id: workspaceId,
            payrun_id: payrun.id,
            staff_member_id: line.staff.id,
            hours: hours || 0,
            gross,
            tax: 0,
            super_amount: 0,
            net: gross, // provisional until processed
            notes: line.notes || null,
          },
          { transaction: t },
        );
      }

      return payrunRepository.findById(payrun.id, workspaceId, t);
    });
  },

  /** Replace draft lines / dates. Only draft pay runs are editable. */
  async update(workspaceId, id, data) {
    return sequelize.transaction(async (t) => {
      const payrun = await payrunRepository.findById(id, workspaceId, t);
      if (!payrun) throw new NotFoundError('Pay run');
      if (payrun.status !== 'draft') {
        throw new ConflictError('Only draft pay runs can be edited');
      }

      const patch = {};
      for (const key of ['period_start', 'period_end', 'payment_date', 'pay_frequency']) {
        if (key in data) patch[key] = data[key];
      }
      if (Object.keys(patch).length) await payrun.update(patch, { transaction: t });

      if (data.items) {
        await PayrunItem.destroy({ where: { payrun_id: id, workspace_id: workspaceId }, transaction: t });
        const freq = patch.pay_frequency || payrun.pay_frequency;
        for (const item of data.items) {
          const staff = await staffRepository.findById(item.staff_member_id, workspaceId, t);
          if (!staff) throw new ValidationError(`Unknown staff member ${item.staff_member_id}`);
          const hours = item.hours != null ? item.hours : staff.standard_hours;
          const gross = computeGross(staff, hours, item.gross, freq);
          await PayrunItem.create(
            {
              workspace_id: workspaceId,
              payrun_id: id,
              staff_member_id: staff.id,
              hours: hours || 0,
              gross,
              tax: 0,
              super_amount: 0,
              net: gross,
              notes: item.notes || null,
            },
            { transaction: t },
          );
        }
      }

      return payrunRepository.findById(id, workspaceId, t);
    });
  },

  /**
   * Calculate tax/super/net per line, post the wages journal, and accrue super
   * contributions (Epic 9.3). Idempotent: a run already processed is returned
   * unchanged; a paid run is rejected.
   */
  async process(workspaceId, userId, id) {
    return sequelize.transaction(async (t) => {
      const payrun = await payrunRepository.findById(id, workspaceId, t);
      if (!payrun) throw new NotFoundError('Pay run');
      if (payrun.status === 'paid') throw new ConflictError('Pay run is already paid');
      if (payrun.status === 'processed') return payrun; // no-op

      const fy = financialYearOf(payrun.payment_date);
      const quarter = superQuarterOf(payrun.payment_date);
      let totalGross = 0;
      let totalTax = 0;
      let totalSuper = 0;
      let totalNet = 0;

      for (const item of payrun.items) {
        const staff = await staffRepository.findById(item.staff_member_id, workspaceId, t);
        const gross = round2(item.gross);
        const tax = calculatePaygWithholding({
          gross,
          payFrequency: payrun.pay_frequency,
          taxScale: staff?.tax_scale || '2',
          financialYear: fy,
        });
        const superAmt = calculateSuper(gross, staff?.super_rate);
        const net = round2(gross - tax);

        await item.update({ tax, super_amount: superAmt, net }, { transaction: t });

        if (superAmt > 0) {
          await SuperContribution.create(
            {
              workspace_id: workspaceId,
              staff_member_id: item.staff_member_id,
              payrun_id: payrun.id,
              quarter,
              period_start: payrun.period_start,
              period_end: payrun.period_end,
              amount: superAmt,
              fund_name: staff?.super_fund_name || null,
              status: 'accrued',
            },
            { transaction: t },
          );
        }

        totalGross = round2(totalGross + gross);
        totalTax = round2(totalTax + tax);
        totalSuper = round2(totalSuper + superAmt);
        totalNet = round2(totalNet + net);
      }

      await payrun.update(
        {
          total_gross: totalGross,
          total_tax: totalTax,
          total_super: totalSuper,
          total_net: totalNet,
          status: 'processed',
          processed_at: new Date(),
        },
        { transaction: t },
      );

      const entry = await postingService.postPayrun(
        workspaceId,
        { payrun, entry_date: payrun.payment_date, created_by: userId },
        t,
      );
      await payrun.update({ journal_entry_id: entry.id }, { transaction: t });

      return payrunRepository.findById(id, workspaceId, t);
    });
  },

  /** Post the bank-leg journal and close the pay run (Epic 9.4). */
  async markPaid(workspaceId, userId, id, data) {
    return sequelize.transaction(async (t) => {
      const payrun = await payrunRepository.findById(id, workspaceId, t);
      if (!payrun) throw new NotFoundError('Pay run');
      if (payrun.status === 'draft') throw new ConflictError('Process the pay run before marking it paid');
      if (payrun.status === 'paid') return payrun; // no-op

      if (data?.payment_date) await payrun.update({ payment_date: data.payment_date }, { transaction: t });

      const entry = await postingService.postPayrunPayment(
        workspaceId,
        { payrun, entry_date: payrun.payment_date, created_by: userId },
        t,
      );
      await payrun.update(
        { status: 'paid', paid_at: new Date(), paid_journal_entry_id: entry.id },
        { transaction: t },
      );

      return payrunRepository.findById(id, workspaceId, t);
    });
  },

  async remove(workspaceId, id) {
    const payrun = await payrunRepository.findById(id, workspaceId);
    if (!payrun) throw new NotFoundError('Pay run');
    if (payrun.status !== 'draft') throw new ConflictError('Only draft pay runs can be deleted');
    await payrunRepository.softDelete(id, workspaceId);
    return { id, deleted: true };
  },
};

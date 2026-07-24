import { NotFoundError, ValidationError, ConflictError } from '../../lib/errors.js';
import { db } from '../../db/models/index.js';
import { postingService } from '../journal/posting.service.js';
import { staffRepository } from './staff.repository.js';
import { superContributionRepository, encodeCursor } from './super-contribution.repository.js';

const { sequelize, SuperContribution } = db;

export const superContributionService = {
  async list(workspaceId, query) {
    const { status, staff_member_id, cursor, limit } = query;
    const rows = await superContributionRepository.list(workspaceId, {
      status,
      staff_member_id,
      cursor,
      limit,
    });
    const hasMore = rows.length > limit;
    const data = hasMore ? rows.slice(0, limit) : rows;
    const next_cursor = hasMore ? encodeCursor(data[data.length - 1]) : null;
    return { data, next_cursor };
  },

  /** Manually record a super accrual (most are created automatically on process). */
  async create(workspaceId, data) {
    const staff = await staffRepository.findById(data.staff_member_id, workspaceId);
    if (!staff) throw new ValidationError(`Unknown staff member ${data.staff_member_id}`);
    return SuperContribution.create({
      workspace_id: workspaceId,
      staff_member_id: data.staff_member_id,
      amount: data.amount,
      quarter: data.quarter || null,
      period_start: data.period_start || null,
      period_end: data.period_end || null,
      fund_name: data.fund_name || staff.super_fund_name || null,
      status: 'accrued',
    });
  },

  /** Remit an accrued contribution to the fund; posts Dr Super Payable / Cr Bank. */
  async markPaid(workspaceId, userId, id, data) {
    return sequelize.transaction(async (t) => {
      const contribution = await superContributionRepository.findById(id, workspaceId, t);
      if (!contribution) throw new NotFoundError('Super contribution');
      if (contribution.status === 'paid') return contribution; // no-op
      if (Number(contribution.amount) <= 0) {
        throw new ConflictError('Cannot pay a zero-amount contribution');
      }

      const paidDate = data?.paid_date || new Date();
      const entry = await postingService.postSuperPayment(
        workspaceId,
        { contribution, entry_date: paidDate, created_by: userId },
        t,
      );
      await contribution.update(
        { status: 'paid', paid_date: paidDate, journal_entry_id: entry.id },
        { transaction: t },
      );
      return contribution;
    });
  },
};

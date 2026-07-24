import { Op, UniqueConstraintError } from 'sequelize';
import { ConflictError, NotFoundError, ValidationError } from '../../lib/errors.js';
import { db } from '../../db/models/index.js';
import { customerSegmentRepository } from './customer-segment.repository.js';
import { customerRepository } from './customer.repository.js';

const { Customer } = db;

function project(row, extra = {}) {
  if (!row) return null;
  const r = row.toJSON ? row.toJSON() : row;
  return {
    id: r.id,
    workspace_id: r.workspace_id,
    name: r.name,
    description: r.description,
    color: r.color,
    type: r.type,
    criteria: r.criteria || null,
    created_at: r.created_at ?? r.createdAt,
    updated_at: r.updated_at ?? r.updatedAt,
    ...extra,
  };
}

function blankToNull(v) {
  if (v === undefined) return undefined;
  if (v === '' || v === null) return null;
  return v;
}

// ── Criteria → Sequelize where ───────────────────────────────────
//
// Each rule kind maps to a where-fragment. The evaluator combines
// the fragments under `match: all` (AND) or `match: any` (OR). All
// rules execute as a single indexed query against `customers`.
//
// `days_since_lt` / `days_since_gt` translate the rule's `value`
// (number of days) into a concrete date threshold computed from
// "now" at query time — so the segment drifts as time passes, which
// is the whole point of a criteria segment.

function ruleToWhere(rule, now) {
  const { field, op, value } = rule;
  switch (field) {
    case 'segment':
    case 'status':
    case 'source':
      return { [field]: value };

    case 'tags': {
      // JSON_CONTAINS for has_any / has_all. `has_all` AND's a
      // JSON_CONTAINS per tag; `has_any` OR's them.
      const literals = value.map((tag) =>
        Customer.sequelize.literal(
          `JSON_CONTAINS(\`Customer\`.\`tags\`, ${Customer.sequelize.escape(JSON.stringify(tag))})`,
        ),
      );
      return op === 'has_all' ? { [Op.and]: literals } : { [Op.or]: literals };
    }

    case 'total_spent':
      return { total_spent: { [op === 'gte' ? Op.gte : Op.lte]: Number(value) } };

    case 'orders_count':
      return { orders_count: { [op === 'gte' ? Op.gte : Op.lte]: Number(value) } };

    case 'city':
      return { city: { [Op.like]: `%${value}%` } };

    case 'last_order_at':
      if (op === 'never') {
        // Customers who have never placed an order at all.
        return { last_order_at: { [Op.is]: null } };
      }
      {
        const days = Number(value);
        const threshold = new Date(now.getTime() - days * 86_400_000);
        return op === 'days_since_lt'
          ? { last_order_at: { [Op.gte]: threshold } }
          : { last_order_at: { [Op.lte]: threshold } };
      }

    case 'created_at': {
      const days = Number(value);
      const threshold = new Date(now.getTime() - days * 86_400_000);
      return op === 'days_since_lt'
        ? { created_at: { [Op.gte]: threshold } }
        : { created_at: { [Op.lte]: threshold } };
    }

    default:
      throw new ValidationError(`Unsupported segment rule: ${field}`);
  }
}

function buildWhere(workspaceId, criteria, now) {
  const fragments = criteria.rules.map((r) => ruleToWhere(r, now));
  const combiner = criteria.match === 'any' ? Op.or : Op.and;
  return { workspace_id: workspaceId, [combiner]: fragments };
}

function rethrowNameConflict(err, name) {
  if (err instanceof UniqueConstraintError) {
    throw new ConflictError(`A segment named "${name}" already exists`);
  }
  throw err;
}

export const customerSegmentService = {
  async list(workspaceId, query) {
    const { rows, nextCursor } = await customerSegmentRepository.list(workspaceId, query);
    return { data: rows.map(project), next_cursor: nextCursor };
  },

  async getById(workspaceId, id) {
    const row = await customerSegmentRepository.findById(id, workspaceId);
    if (!row) throw new NotFoundError('Segment');
    let count = 0;
    if (row.type === 'static') {
      count = await customerSegmentRepository.countMembers(id, workspaceId);
    } else {
      count = await this.previewCount(workspaceId, row.criteria);
    }
    return project(row, { member_count: count });
  },

  async create(workspaceId, data, ctx = {}) {
    const name = String(data.name).trim();
    try {
      const row = await customerSegmentRepository.create({
        workspace_id: workspaceId,
        name,
        description: blankToNull(data.description),
        color: blankToNull(data.color),
        type: data.type || 'criteria',
        criteria: data.type === 'static' ? null : data.criteria || null,
        created_by_user_id: ctx.userId || null,
      });
      return this.getById(workspaceId, row.id);
    } catch (err) {
      rethrowNameConflict(err, name);
    }
  },

  async update(workspaceId, id, data) {
    const existing = await customerSegmentRepository.findById(id, workspaceId);
    if (!existing) throw new NotFoundError('Segment');

    const next = {};
    if (data.name !== undefined) next.name = String(data.name).trim();
    if (data.description !== undefined) next.description = blankToNull(data.description);
    if (data.color !== undefined) next.color = blankToNull(data.color);
    if (data.criteria !== undefined) {
      if (existing.type !== 'criteria') {
        throw new ValidationError('Only criteria segments can change their criteria');
      }
      next.criteria = data.criteria;
    }
    try {
      await customerSegmentRepository.update(id, workspaceId, next);
    } catch (err) {
      rethrowNameConflict(err, next.name || existing.name);
    }
    return this.getById(workspaceId, id);
  },

  async remove(workspaceId, id) {
    const existing = await customerSegmentRepository.findById(id, workspaceId);
    if (!existing) throw new NotFoundError('Segment');
    await customerSegmentRepository.remove(id, workspaceId);
    return { id, deleted: true };
  },

  // ── Criteria evaluation ──────────────────────────────────────────
  //
  // Called by the campaign send pipeline (Jira 6.x). Returns matching
  // Customer rows. We expose two flavours:
  //
  //   evaluate()    — full Customer rows (used by send)
  //   previewCount() — just the count (used by the segment editor)
  //
  // Both share the same where-builder so a previewed count is
  // guaranteed to match the actual audience at send time (modulo
  // customer data drift between preview and send).

  async evaluate(workspaceId, segmentOrCriteria, { limit = 1000 } = {}) {
    const criteria = await this._resolveCriteria(workspaceId, segmentOrCriteria);
    const where = buildWhere(workspaceId, criteria, new Date());
    return Customer.findAll({
      where,
      limit,
      order: [['created_at', 'DESC']],
    });
  },

  async previewCount(workspaceId, segmentOrCriteria) {
    const criteria = await this._resolveCriteria(workspaceId, segmentOrCriteria);
    if (!criteria) return 0;
    return Customer.count({ where: buildWhere(workspaceId, criteria, new Date()) });
  },

  async _resolveCriteria(workspaceId, segmentOrCriteria) {
    if (!segmentOrCriteria) return null;
    if (typeof segmentOrCriteria === 'string') {
      const segment = await customerSegmentRepository.findById(segmentOrCriteria, workspaceId);
      if (!segment) throw new NotFoundError('Segment');
      if (segment.type !== 'criteria') {
        throw new ValidationError('evaluate() called on a static segment');
      }
      return segment.criteria;
    }
    return segmentOrCriteria.rules ? segmentOrCriteria : segmentOrCriteria.criteria || null;
  },

  // ── Static membership ────────────────────────────────────────────

  async addMembers(workspaceId, segmentId, customerIds) {
    const segment = await customerSegmentRepository.findById(segmentId, workspaceId);
    if (!segment) throw new NotFoundError('Segment');
    if (segment.type !== 'static') {
      throw new ValidationError(
        'Cannot add members to a criteria segment — its audience is computed at send time',
      );
    }
    // Tenancy gate — every id must belong to this workspace before
    // we touch the membership table. Cheaper as a single IN query.
    const valid = await Customer.findAll({
      where: { workspace_id: workspaceId, id: { [Op.in]: customerIds } },
      attributes: ['id'],
      raw: true,
    });
    const validIds = valid.map((r) => r.id);
    if (validIds.length === 0) {
      return { added: 0, skipped: customerIds.length };
    }
    await customerSegmentRepository.addMembers(segmentId, workspaceId, validIds);
    return { added: validIds.length, skipped: customerIds.length - validIds.length };
  },

  async removeMembers(workspaceId, segmentId, customerIds) {
    const segment = await customerSegmentRepository.findById(segmentId, workspaceId);
    if (!segment) throw new NotFoundError('Segment');
    if (segment.type !== 'static') {
      throw new ValidationError('Cannot remove members from a criteria segment');
    }
    const removed = await customerSegmentRepository.removeMembers(segmentId, workspaceId, customerIds);
    return { removed };
  },

  async listMembers(workspaceId, segmentId, query) {
    const segment = await customerSegmentRepository.findById(segmentId, workspaceId);
    if (!segment) throw new NotFoundError('Segment');
    if (segment.type === 'criteria') {
      // For criteria segments, the "members" are the live evaluation
      // result — paginated against the customers table directly.
      const rows = await this.evaluate(workspaceId, segment, { limit: query.limit || 50 });
      return {
        data: rows.map((r) => ({ id: r.id, name: r.name, email: r.email, segment: r.segment })),
        next_cursor: null, // criteria evaluate uses a hard limit, not cursor
        live: true,
      };
    }
    const { rows, nextCursor } = await customerSegmentRepository.listMembers(segmentId, workspaceId, query);
    return {
      data: rows.map((r) => {
        const c = r.Customer?.toJSON ? r.Customer.toJSON() : r.Customer;
        return c
          ? { id: c.id, name: c.name, email: c.email, segment: c.segment, added_at: r.added_at }
          : { customer_id: r.customer_id, added_at: r.added_at };
      }),
      next_cursor: nextCursor,
      live: false,
    };
  },

  // ── Preview helper for the editor ────────────────────────────────
  async preview(workspaceId, criteria, { limit = 20 } = {}) {
    const count = await this.previewCount(workspaceId, criteria);
    const rows = await this.evaluate(workspaceId, criteria, { limit });
    return {
      count,
      sample: rows.map((r) => ({
        id: r.id,
        name: r.name,
        email: r.email,
        segment: r.segment,
        status: r.status,
        total_spent: Number(r.total_spent),
        orders_count: Number(r.orders_count),
      })),
    };
  },

  // Look up segments a customer is in — drives the chip cluster on the
  // CRM detail page. Returns BOTH static memberships and live-evaluated
  // criteria matches. We keep it light: name + id + color only.
  async listForCustomer(workspaceId, customerId) {
    const customer = await customerRepository.findById(customerId, workspaceId);
    if (!customer) throw new NotFoundError('Customer');
    const all = await db.CustomerSegment.findAll({
      where: { workspace_id: workspaceId },
      order: [['name', 'ASC']],
    });
    const out = [];
    for (const seg of all) {
      if (seg.type === 'static') {
        const m = await db.CustomerSegmentMember.findOne({
          where: { segment_id: seg.id, customer_id: customerId, workspace_id: workspaceId },
        });
        if (m) out.push({ id: seg.id, name: seg.name, color: seg.color, type: 'static' });
      } else if (seg.criteria) {
        const count = await Customer.count({
          where: {
            ...buildWhere(workspaceId, seg.criteria, new Date()),
            id: customerId,
          },
        });
        if (count > 0) out.push({ id: seg.id, name: seg.name, color: seg.color, type: 'criteria' });
      }
    }
    return out;
  },
};

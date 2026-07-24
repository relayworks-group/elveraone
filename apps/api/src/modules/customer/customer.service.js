import { Op, UniqueConstraintError } from 'sequelize';
import { ConflictError, NotFoundError } from '../../lib/errors.js';
import { db } from '../../db/models/index.js';
import { customerRepository } from './customer.repository.js';

const { Customer, Order } = db;

function round2(n) {
  return Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
}

function blankToNull(v) {
  if (v === undefined) return undefined;
  if (v === '' || v === null) return null;
  return v;
}

function rethrowEmailConflict(err, email) {
  if (err instanceof UniqueConstraintError) {
    throw new ConflictError(`A customer with email "${email}" already exists`);
  }
  throw err;
}

// Project a Sequelize row into the DTO returned by the API. Decimal
// columns come back as strings — cast to numbers at the boundary so
// clients don't need to know about Sequelize's quirks.
function project(row) {
  if (!row) return null;
  const r = row.toJSON ? row.toJSON() : row;
  return {
    id: r.id,
    workspace_id: r.workspace_id,
    name: r.name,
    email: r.email,
    phone: r.phone,
    company: r.company,
    address: r.address || {},
    city: r.city,
    segment: r.segment,
    status: r.status,
    tags: Array.isArray(r.tags) ? r.tags : [],
    source: r.source,
    notes: r.notes,
    last_contact_date: r.last_contact_date,
    marketing_consent: !!r.marketing_consent,
    unsubscribed_at: r.unsubscribed_at,
    total_spent: Number(r.total_spent),
    orders_count: Number(r.orders_count),
    last_order_at: r.last_order_at,
    created_at: r.created_at ?? r.createdAt,
    updated_at: r.updated_at ?? r.updatedAt,
  };
}

export const customerService = {
  async list(workspaceId, query) {
    const { rows, nextCursor } = await customerRepository.list(workspaceId, query);
    return { data: rows.map(project), next_cursor: nextCursor };
  },

  async getById(workspaceId, id) {
    const row = await customerRepository.findById(id, workspaceId);
    if (!row) throw new NotFoundError('Customer');
    return project(row);
  },

  async create(workspaceId, data) {
    const email = String(data.email || '')
      .trim()
      .toLowerCase();
    // Pre-check so we surface a clean 409 instead of relying on the
    // unique-index race (which still wins on truly concurrent writes,
    // and is caught below).
    const existing = await customerRepository.findByEmail(workspaceId, email);
    if (existing) {
      throw new ConflictError(`A customer with email "${email}" already exists`);
    }
    try {
      const row = await Customer.create({
        workspace_id: workspaceId,
        name: data.name,
        email,
        phone: blankToNull(data.phone),
        company: blankToNull(data.company),
        city: blankToNull(data.city),
        address: data.address || {},
        segment: data.segment || 'retail',
        status: data.status || 'active',
        tags: Array.isArray(data.tags) ? data.tags : [],
        source: data.source || null,
        notes: blankToNull(data.notes),
        last_contact_date: data.last_contact_date || null,
        // Record the consent decision (and its provenance) when opting in.
        ...(data.marketing_consent
          ? {
              marketing_consent: true,
              marketing_consent_at: new Date(),
              marketing_consent_source: 'manual',
            }
          : {}),
      });
      // Backfill stats from any orders that already match this email
      // — common when the storefront has been running a while.
      await this.recomputeStats(workspaceId, row.id);
      return this.getById(workspaceId, row.id);
    } catch (err) {
      rethrowEmailConflict(err, email);
    }
  },

  async update(workspaceId, id, data) {
    const existing = await customerRepository.findById(id, workspaceId);
    if (!existing) throw new NotFoundError('Customer');

    const next = {};
    if (data.name !== undefined) next.name = data.name;
    if (data.email !== undefined) next.email = String(data.email).trim().toLowerCase();
    if (data.phone !== undefined) next.phone = blankToNull(data.phone);
    if (data.company !== undefined) next.company = blankToNull(data.company);
    if (data.city !== undefined) next.city = blankToNull(data.city);
    if (data.address !== undefined) next.address = data.address || {};
    if (data.segment !== undefined) next.segment = data.segment;
    if (data.status !== undefined) next.status = data.status;
    if (data.tags !== undefined) next.tags = Array.isArray(data.tags) ? data.tags : [];
    if (data.source !== undefined) next.source = data.source || null;
    if (data.notes !== undefined) next.notes = blankToNull(data.notes);
    if (data.last_contact_date !== undefined) {
      next.last_contact_date = data.last_contact_date || null;
    }
    if (data.marketing_consent !== undefined) {
      next.marketing_consent = !!data.marketing_consent;
      // Stamp when/how consent was granted; leave the historical record on opt-out.
      if (data.marketing_consent) {
        next.marketing_consent_at = new Date();
        next.marketing_consent_source = 'manual';
      }
    }

    try {
      await customerRepository.update(id, workspaceId, next);
    } catch (err) {
      rethrowEmailConflict(err, next.email || existing.email);
    }
    // If the email changed, recompute stats — the new email might
    // match a different set of orders.
    if (next.email && next.email !== existing.email) {
      await this.recomputeStats(workspaceId, id);
    }
    return this.getById(workspaceId, id);
  },

  async remove(workspaceId, id) {
    const existing = await customerRepository.findById(id, workspaceId);
    if (!existing) throw new NotFoundError('Customer');
    await customerRepository.softDelete(id, workspaceId);
    return { id, deleted: true };
  },

  // ── Derived-field maintenance ────────────────────────────────────
  //
  // `total_spent` and `orders_count` are cached on the customer row.
  // They're rebuilt from the orders table by matching
  // `customers.email` ↔ `orders.contact_email` (case-insensitive,
  // emails are stored lower-case both sides).
  //
  // Only orders in a "money-counted" state count toward totals — paid,
  // partially refunded, completed (excludes draft / void / refunded).
  // The list is conservative; we'd rather under-count than misstate.
  //
  // Called from:
  //   - create()           — backfill at-rest data
  //   - update() (email)   — re-match against orders
  //   - recomputeAll()     — admin tool (one row at a time)
  //   - Order events       — Jira 6.x stitch this in via the order
  //                          service so payment flips re-derive
  //                          customer stats.
  async recomputeStats(workspaceId, customerId) {
    const customer = await customerRepository.findById(customerId, workspaceId);
    if (!customer) return null;
    return this.recomputeStatsByEmail(workspaceId, customer.email);
  },

  async recomputeStatsByEmail(workspaceId, email) {
    const normEmail = String(email || '')
      .trim()
      .toLowerCase();
    if (!normEmail) return null;

    // Orders that count toward "spend". Refunded orders subtract the
    // refund amount via Order.total being decremented at refund time;
    // we re-sum here so the cache stays consistent.
    const orders = await Order.findAll({
      where: {
        workspace_id: workspaceId,
        contact_email: normEmail,
        status: { [Op.in]: ['paid', 'completed', 'partially_refunded'] },
      },
      attributes: ['total', 'created_at'],
      order: [['created_at', 'DESC']],
      raw: true,
    });

    const stats = orders.reduce(
      (acc, o) => {
        acc.orders_count += 1;
        acc.total_spent += Number(o.total) || 0;
        if (!acc.last_order_at || new Date(o.created_at) > acc.last_order_at) {
          acc.last_order_at = new Date(o.created_at);
        }
        return acc;
      },
      { orders_count: 0, total_spent: 0, last_order_at: null },
    );

    await Customer.update(
      {
        orders_count: stats.orders_count,
        total_spent: round2(stats.total_spent),
        last_order_at: stats.last_order_at,
      },
      { where: { workspace_id: workspaceId, email: normEmail } },
    );

    return stats;
  },
};

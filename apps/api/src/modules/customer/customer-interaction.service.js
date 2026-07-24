import { NotFoundError } from '../../lib/errors.js';
import { db } from '../../db/models/index.js';
import { sequelize } from '../../db/connection.js';
import { logger } from '../../lib/logger.js';
import { customerRepository } from './customer.repository.js';
import { customerInteractionRepository } from './customer-interaction.repository.js';

const { Customer } = db;

function project(row) {
  if (!row) return null;
  const r = row.toJSON ? row.toJSON() : row;
  return {
    id: r.id,
    workspace_id: r.workspace_id,
    customer_id: r.customer_id,
    type: r.type,
    direction: r.direction,
    subject: r.subject,
    body: r.body,
    channel_metadata: r.channel_metadata || {},
    recorded_by_user_id: r.recorded_by_user_id,
    occurred_at: r.occurred_at,
    created_at: r.created_at ?? r.createdAt,
  };
}

// `note` is always internal; we force the direction so a client
// passing `direction: 'outbound', type: 'note'` doesn't pollute the
// inbound/outbound timeline.
function normaliseDirection(type, direction) {
  if (type === 'note') return 'internal';
  return direction || 'outbound';
}

export const customerInteractionService = {
  async list(workspaceId, customerId, query) {
    const customer = await customerRepository.findById(customerId, workspaceId);
    if (!customer) throw new NotFoundError('Customer');
    const { rows, nextCursor } = await customerInteractionRepository.list(workspaceId, customerId, query);
    return { data: rows.map(project), next_cursor: nextCursor };
  },

  async create(workspaceId, customerId, body, ctx = {}) {
    const customer = await customerRepository.findById(customerId, workspaceId);
    if (!customer) throw new NotFoundError('Customer');

    const occurredAt = body.occurred_at ? new Date(body.occurred_at) : new Date();

    const result = await sequelize.transaction(async (t) => {
      const row = await customerInteractionRepository.create(
        {
          workspace_id: workspaceId,
          customer_id: customerId,
          type: body.type,
          direction: normaliseDirection(body.type, body.direction),
          subject: body.subject || null,
          body: body.body || null,
          channel_metadata: body.channel_metadata || {},
          recorded_by_user_id: ctx.userId || null,
          occurred_at: occurredAt,
        },
        { transaction: t },
      );

      // Side-effect: bump `customer.last_contact_date` to today if the
      // interaction is newer than the existing value. Notes don't
      // count as "contact" — they're internal — so the date only
      // advances on email/sms/call.
      if (body.type !== 'note') {
        const isoDate = occurredAt.toISOString().slice(0, 10);
        const existing = customer.last_contact_date ? String(customer.last_contact_date) : null;
        if (!existing || isoDate > existing) {
          await Customer.update(
            { last_contact_date: isoDate },
            { where: { id: customerId, workspace_id: workspaceId }, transaction: t },
          );
        }
      }

      return row;
    });

    logger.info(
      { workspaceId, customerId, interactionId: result.id, type: result.type },
      'customer interaction logged',
    );
    return project(result);
  },
};

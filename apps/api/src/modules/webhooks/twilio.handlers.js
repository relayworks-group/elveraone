import { Op } from 'sequelize';
import { logger } from '../../lib/logger.js';
import { db } from '../../db/models/index.js';
import { isStopKeyword, isStartKeyword } from '../../integrations/sms/index.js';

const { Customer, BusinessSettings } = db;

// Which workspaces own the receiving number? When one or more do, the
// opt-out is scoped to them. When none do (the shared platform sender),
// it falls back to platform-wide so a STOP is always honoured.
async function workspaceScopeFor(to) {
  const num = String(to || '').trim();
  if (!num) return null;
  const owners = await BusinessSettings.findAll({
    where: { sms_sender_id: num },
    attributes: ['workspace_id'],
    raw: true,
  });
  if (!owners.length) return null;
  return { [Op.in]: owners.map((o) => o.workspace_id) };
}

/**
 * Process an inbound SMS. STOP/START keywords flip a customer's opt-out.
 * Scope is per-workspace when the receiving number (`to`) is a workspace's
 * own sender; otherwise platform-wide (shared sender) by phone number.
 *
 * @param {{ from: string, to?: string, body: string }} msg
 * @returns {Promise<{ action: 'unsubscribed'|'resubscribed'|'ignored', count: number, scoped: boolean }>}
 */
export async function handleInboundSms({ from, to, body }) {
  const phone = String(from || '').trim();
  if (!phone) return { action: 'ignored', count: 0, scoped: false };

  const scope = await workspaceScopeFor(to);
  const scoped = scope !== null;
  const base = { phone, ...(scope && { workspace_id: scope }) };

  if (isStopKeyword(body)) {
    const [count] = await Customer.update(
      { unsubscribed_at: new Date() },
      { where: { ...base, unsubscribed_at: null } },
    );
    logger.info({ phone, count, scoped }, 'SMS STOP — customers unsubscribed');
    return { action: 'unsubscribed', count, scoped };
  }

  if (isStartKeyword(body)) {
    const [count] = await Customer.update({ unsubscribed_at: null }, { where: base });
    logger.info({ phone, count, scoped }, 'SMS START — customers re-subscribed');
    return { action: 'resubscribed', count, scoped };
  }

  return { action: 'ignored', count: 0, scoped };
}

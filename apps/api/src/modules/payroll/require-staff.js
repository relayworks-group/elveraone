import { db } from '../../db/models/index.js';
import { ForbiddenError } from '../../lib/errors.js';

const { BusinessSettings } = db;

/**
 * Payroll module gate (Jira 2.12 / EPIC 9): the module is in scope only when
 * BusinessSettings.has_staff is true. Toggling has-staff exposes/hides Payroll
 * — this middleware enforces the API side of that toggle so the routes can't
 * be driven directly while the module is switched off.
 *
 * Runs after the global authorize middleware, so req.workspaceId is set and
 * RBAC (admin-only) has already passed.
 */
export async function requireStaffEnabled(req, _res, next) {
  const settings = await BusinessSettings.findOne({
    where: { workspace_id: req.workspaceId },
    attributes: ['has_staff'],
  });
  if (!settings?.has_staff) {
    throw new ForbiddenError('Payroll is not enabled for this workspace — turn on "has staff" in business settings');
  }
  next();
}

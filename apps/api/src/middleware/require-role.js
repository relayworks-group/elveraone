import { ForbiddenError } from '../lib/errors.js';

const ROLE_HIERARCHY = { viewer: 0, member: 1, admin: 2, owner: 3 };

/**
 * Requires the user to have at least the specified workspace role.
 * Must be used after authenticate + resolveWorkspace.
 *
 * @param {'viewer'|'member'|'admin'|'owner'} minimumRole
 */
export const requireRole = (minimumRole) => (req, _res, next) => {
  const userLevel = ROLE_HIERARCHY[req.role];
  const requiredLevel = ROLE_HIERARCHY[minimumRole];

  if (userLevel == null || userLevel < requiredLevel) {
    throw new ForbiddenError();
  }

  next();
};

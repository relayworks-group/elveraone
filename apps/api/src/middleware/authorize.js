import jwt from 'jsonwebtoken';
import { config } from '../lib/config.js';
import { db } from '../db/models/index.js';
import { sessionManager } from '../lib/session.js';
import { UnauthorizedError, ForbiddenError, ValidationError } from '../lib/errors.js';
import { PERMISSIONS } from './permissions.js';

const WORKSPACE_ROLE_HIERARCHY = { viewer: 0, member: 1, admin: 2, owner: 3 };

/**
 * Normalize an Express route path to match the permission table.
 * e.g. "/v1/products/01HYQZ123" → "GET /products/:id"
 */
function matchRoute(method, path) {
  // Strip /v1 prefix
  const clean = path.replace(/^\/v1/, '');

  // Try exact match first
  const exact = `${method} ${clean}`;
  if (PERMISSIONS[exact]) return PERMISSIONS[exact];

  // Replace ULID-like segments (26 chars) or any ID-like segment with :param patterns
  const segments = clean.split('/').filter(Boolean);
  for (let i = segments.length - 1; i >= 0; i--) {
    // Try replacing this segment with common param names
    const paramNames = [':id', ':memberId', ':sessionId', ':workspaceId', ':inviteId'];
    for (const param of paramNames) {
      const trial = [...segments];
      trial[i] = param;
      const key = `${method} /${trial.join('/')}`;
      if (PERMISSIONS[key]) return PERMISSIONS[key];
    }
  }

  return null;
}

/**
 * Unified RBAC middleware. Replaces the 3-step authenticate + resolveWorkspace + requireRole chain.
 *
 * For each request:
 *  1. Look up the route in the permission table
 *  2. If public, pass through
 *  3. Authenticate (JWT from cookie or Bearer)
 *  4. If platform_role required, check user.platform_role
 *  5. If workspace_role required, resolve workspace from header and check membership
 *  6. All 403s use the same generic message — no information leak
 */
export const authorize = async (req, _res, next) => {
  // Use originalUrl (full path) and strip query string
  const urlPath = req.originalUrl.split('?')[0];
  const permission = matchRoute(req.method, urlPath);

  // If route not in table, default to authenticated + workspace viewer
  const rule = permission || { workspace_role: 'viewer', platform_role: null };

  // Public routes skip auth entirely
  if (rule.public) return next();

  // ── Step 1: Authenticate ──
  const token =
    req.signedCookies?.accessToken ||
    req.headers.authorization?.replace('Bearer ', '');

  if (!token) throw new UnauthorizedError();

  let payload;
  try {
    payload = jwt.verify(token, config.jwt.accessSecret);
  } catch {
    throw new UnauthorizedError('Invalid or expired token');
  }

  req.userId = payload.sub;
  req.sessionId = payload.sessionId || req.signedCookies?.sessionId || null;

  if (req.sessionId) {
    const live = await sessionManager.get(req.sessionId);
    if (!live) throw new UnauthorizedError('Session has been revoked');
  }

  // ── Step 2: Platform role check ──
  if (rule.platform_role) {
    const user = await db.User.findByPk(req.userId, {
      attributes: ['id', 'platform_role'],
    });

    if (!user || user.platform_role !== rule.platform_role) {
      // Generic 403 — don't reveal whether user exists or route exists
      throw new ForbiddenError();
    }

    req.platformRole = user.platform_role;
  }

  // ── Step 3: Workspace role check ──
  if (rule.workspace_role) {
    const workspaceId = req.headers['x-workspace-id'];

    if (!workspaceId) {
      throw new ValidationError('Workspace context is required (X-Workspace-Id header)');
    }

    // Body must never override workspace
    if (req.body?.workspace_id && req.body.workspace_id !== workspaceId) {
      throw new ValidationError('workspace_id in body conflicts with header');
    }

    const membership = await db.WorkspaceMember.findOne({
      where: { workspace_id: workspaceId, user_id: req.userId },
    });

    // Generic 403 for both "workspace doesn't exist" and "not a member"
    // No information leak about whether the workspace exists
    if (!membership) {
      throw new ForbiddenError();
    }

    const userLevel = WORKSPACE_ROLE_HIERARCHY[membership.role];
    const requiredLevel = WORKSPACE_ROLE_HIERARCHY[rule.workspace_role];

    if (userLevel < requiredLevel) {
      throw new ForbiddenError();
    }

    req.workspaceId = workspaceId;
    req.role = membership.role;
  }

  next();
};

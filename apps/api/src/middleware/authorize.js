import jwt from 'jsonwebtoken';
import { config } from '../lib/config.js';
import { db } from '../db/models/index.js';
import { sessionManager } from '../lib/session.js';
import { UnauthorizedError, ForbiddenError, ValidationError } from '../lib/errors.js';
import { PERMISSIONS } from './permissions.js';

const WORKSPACE_ROLE_HIERARCHY = { viewer: 0, member: 1, admin: 2, owner: 3 };

/**
 * Normalize an Express route path to match the permission table.
 * Replaces every ULID-shape segment (26 chars, base32 Crockford alphabet) with
 * `:id`, so `/v1/products/01HYQZ.../variations/01HZA...` becomes
 * `GET /products/:id/variations/:id`. Param names in the permission table are
 * documentation-only; the matcher treats every ULID slot the same.
 */
const ULID_RE = /^[0-9A-HJKMNP-TV-Z]{26}$/i;

// Pre-compile permission keys that contain `:`-style placeholders into
// regexes once at module load. The matcher walks them only when exact and
// ULID-normalised lookups fail — i.e. for routes parameterised by a
// non-ULID slug like `/public/stores/:slug`. Compiled patterns cost ~zero
// per request and the table is small (~70 entries).
const PARAM_PATTERNS = Object.entries(PERMISSIONS)
  .filter(([key]) => key.includes(':'))
  .map(([key, value]) => {
    const [method, pattern] = key.split(' ');
    const regex = new RegExp(`^${pattern.replace(/:[a-zA-Z_]+/g, '[^/]+')}$`);
    return { method, regex, value };
  });

function matchRoute(method, path) {
  // Strip /v1 prefix
  const clean = path.replace(/^\/v1/, '');

  // Try exact match first (covers static paths like /auth/login)
  const exact = `${method} ${clean}`;
  if (PERMISSIONS[exact]) return PERMISSIONS[exact];

  // Replace every ULID-shape segment with :id, then look up. Cheap and
  // matches the bulk of admin routes (`/products/:id`, etc.).
  const segments = clean.split('/').filter(Boolean);
  const normalised = segments.map((seg) => (ULID_RE.test(seg) ? ':id' : seg));
  const normalisedKey = `${method} /${normalised.join('/')}`;
  if (PERMISSIONS[normalisedKey]) return PERMISSIONS[normalisedKey];

  // Fall back to pattern matching for non-ULID params (e.g. `:slug`).
  for (const { method: m, regex, value } of PARAM_PATTERNS) {
    if (m === method && regex.test(clean)) return value;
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
  const token = req.signedCookies?.accessToken || req.headers.authorization?.replace('Bearer ', '');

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

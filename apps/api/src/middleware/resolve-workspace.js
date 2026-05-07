import { ForbiddenError, ValidationError } from '../lib/errors.js';
// import { db } from '../db/models/index.js';

/**
 * Resolves workspace context from X-Workspace-Id header.
 * Loads membership row, sets req.workspaceId and req.role.
 * Rejects if body contains a conflicting workspace_id.
 */
export const resolveWorkspace = async (req, _res, next) => {
  const workspaceId = req.headers['x-workspace-id'];

  if (!workspaceId) {
    throw new ValidationError('Workspace context is required (X-Workspace-Id header)');
  }

  if (req.body?.workspace_id && req.body.workspace_id !== workspaceId) {
    throw new ValidationError('workspace_id in body conflicts with header');
  }

  // TODO: uncomment when WorkspaceMember model exists
  // const membership = await db.WorkspaceMember.findOne({
  //   where: { workspace_id: workspaceId, user_id: req.userId },
  // });
  // if (!membership) throw new ForbiddenError('Not a member of this workspace');
  // req.workspaceId = workspaceId;
  // req.role = membership.role;

  // Temporary passthrough until auth is built
  req.workspaceId = workspaceId;
  req.role = 'owner';

  next();
};

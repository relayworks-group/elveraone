import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { resolveWorkspace } from '../../middleware/resolve-workspace.js';
import { requireRole } from '../../middleware/require-role.js';
import { validate } from '../../middleware/validate.js';
import { CreateWorkspaceSchema, InviteMemberSchema, ChangeRoleSchema, AcceptInviteSchema } from '@elvera/shared';
import { workspaceController } from './workspace.controller.js';

const workspaceRoutes = Router();

// All workspace routes require authentication
workspaceRoutes.use(authenticate);

// POST /v1/workspaces — create workspace (no workspace context needed)
workspaceRoutes.post(
  '/',
  validate({ body: CreateWorkspaceSchema }),
  workspaceController.create
);

// GET /v1/workspaces — list user's workspaces
workspaceRoutes.get('/', workspaceController.list);

// POST /v1/workspaces/invites/accept — accept invite (no workspace context, token-based)
workspaceRoutes.post(
  '/invites/accept',
  validate({ body: AcceptInviteSchema }),
  workspaceController.acceptInvite
);

// POST /v1/workspaces/:id/switch — switch current workspace
workspaceRoutes.post('/:id/switch', workspaceController.switchWorkspace);

// ─── Routes below require workspace context (X-Workspace-Id header) ───

// GET /v1/workspaces/members — list members
workspaceRoutes.get(
  '/members',
  resolveWorkspace,
  requireRole('viewer'),
  workspaceController.listMembers
);

// POST /v1/workspaces/members/invite — invite by email
workspaceRoutes.post(
  '/members/invite',
  resolveWorkspace,
  requireRole('admin'),
  validate({ body: InviteMemberSchema }),
  workspaceController.invite
);

// PATCH /v1/workspaces/members/:memberId/role — change member role
workspaceRoutes.patch(
  '/members/:memberId/role',
  resolveWorkspace,
  requireRole('admin'),
  validate({ body: ChangeRoleSchema }),
  workspaceController.changeRole
);

// DELETE /v1/workspaces/members/:memberId — remove member
workspaceRoutes.delete(
  '/members/:memberId',
  resolveWorkspace,
  requireRole('admin'),
  workspaceController.removeMember
);

// GET /v1/workspaces/invites — list pending invites
workspaceRoutes.get(
  '/invites',
  resolveWorkspace,
  requireRole('admin'),
  workspaceController.listInvites
);

export { workspaceRoutes };

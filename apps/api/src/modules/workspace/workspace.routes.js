import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import {
  CreateWorkspaceSchema,
  InviteMemberSchema,
  ChangeRoleSchema,
  AcceptInviteSchema,
  UpdateBusinessSettingsSchema,
  UpdateWorkspaceSchema,
} from '@elvera/shared';
import { workspaceController } from './workspace.controller.js';

const workspaceRoutes = Router();

// Auth + RBAC handled globally by authorize middleware (permissions.js)

// No workspace context needed
workspaceRoutes.post('/', validate({ body: CreateWorkspaceSchema }), workspaceController.create);
workspaceRoutes.get('/', workspaceController.list);
workspaceRoutes.post(
  '/invites/accept',
  validate({ body: AcceptInviteSchema }),
  workspaceController.acceptInvite,
);
workspaceRoutes.post('/:id/switch', workspaceController.switchWorkspace);

// Workspace context resolved by authorize middleware (X-Workspace-Id header)
workspaceRoutes.patch(
  '/current',
  validate({ body: UpdateWorkspaceSchema }),
  workspaceController.updateCurrent,
);
workspaceRoutes.get('/business-settings', workspaceController.getBusinessSettings);
workspaceRoutes.patch(
  '/business-settings',
  validate({ body: UpdateBusinessSettingsSchema }),
  workspaceController.updateBusinessSettings,
);

workspaceRoutes.get('/members', workspaceController.listMembers);
workspaceRoutes.post('/members/invite', validate({ body: InviteMemberSchema }), workspaceController.invite);
workspaceRoutes.patch(
  '/members/:memberId/role',
  validate({ body: ChangeRoleSchema }),
  workspaceController.changeRole,
);
workspaceRoutes.delete('/members/:memberId', workspaceController.removeMember);
workspaceRoutes.get('/invites', workspaceController.listInvites);

export { workspaceRoutes };

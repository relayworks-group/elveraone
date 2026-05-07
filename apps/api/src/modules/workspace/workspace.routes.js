import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import { CreateWorkspaceSchema } from '@elvera/shared';
import { workspaceController } from './workspace.controller.js';

const workspaceRoutes = Router();

// All workspace routes require authentication
workspaceRoutes.use(authenticate);

// POST /v1/workspaces — create workspace (atomic)
workspaceRoutes.post(
  '/',
  validate({ body: CreateWorkspaceSchema }),
  workspaceController.create
);

// POST /v1/workspaces/:id/switch — switch current workspace
workspaceRoutes.post('/:id/switch', workspaceController.switchWorkspace);

// GET /v1/workspaces — list user's workspaces
workspaceRoutes.get('/', workspaceController.list);

export { workspaceRoutes };

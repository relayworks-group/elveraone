import { workspaceService } from './workspace.service.js';

export const workspaceController = {
  async create(req, res) {
    // userId comes from the session (authenticate middleware) — never from the body
    const workspace = await workspaceService.create(req.userId, req.body);
    res.status(201).json({ data: workspace });
  },

  async list(req, res) {
    const workspaces = await workspaceService.listForUser(req.userId);
    res.json({ data: workspaces });
  },
};

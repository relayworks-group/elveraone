import { accountService } from './account.service.js';

export const accountController = {
  async list(req, res) {
    const result = await accountService.list(req.workspaceId, req.query);
    res.json(result);
  },

  async getById(req, res) {
    const data = await accountService.getById(req.workspaceId, req.params.id);
    res.json({ data });
  },

  async create(req, res) {
    const data = await accountService.create(req.workspaceId, req.body);
    res.status(201).json({ data });
  },

  async update(req, res) {
    const data = await accountService.update(req.workspaceId, req.params.id, req.body);
    res.json({ data });
  },

  async remove(req, res) {
    const data = await accountService.remove(req.workspaceId, req.params.id);
    res.json({ data });
  },
};

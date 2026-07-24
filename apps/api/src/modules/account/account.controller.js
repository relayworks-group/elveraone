import { accountService } from './account.service.js';

export const accountController = {
  async list(req, res) {
    const result = await accountService.list(req.workspaceId, req.query);
    res.json(result);
  },

  async getById(req, res) {
    const row = await accountService.getById(req.workspaceId, req.params.id);
    res.json({ data: row });
  },

  async create(req, res) {
    const row = await accountService.create(req.workspaceId, req.body);
    res.status(201).json({ data: row });
  },

  async update(req, res) {
    const row = await accountService.update(req.workspaceId, req.params.id, req.body);
    res.json({ data: row });
  },

  async remove(req, res) {
    const result = await accountService.remove(req.workspaceId, req.params.id);
    res.json({ data: result });
  },

  async seedDefaults(req, res) {
    const result = await accountService.seedDefaults(req.workspaceId);
    res.status(201).json({ data: result });
  },
};

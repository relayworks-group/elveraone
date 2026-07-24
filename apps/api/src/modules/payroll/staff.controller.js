import { staffService } from './staff.service.js';

export const staffController = {
  async list(req, res) {
    const result = await staffService.list(req.workspaceId, req.query);
    res.json(result);
  },

  async getById(req, res) {
    const row = await staffService.getById(req.workspaceId, req.params.id);
    res.json({ data: row });
  },

  async create(req, res) {
    const row = await staffService.create(req.workspaceId, req.body);
    res.status(201).json({ data: row });
  },

  async update(req, res) {
    const row = await staffService.update(req.workspaceId, req.params.id, req.body);
    res.json({ data: row });
  },

  async remove(req, res) {
    const result = await staffService.remove(req.workspaceId, req.params.id);
    res.json({ data: result });
  },
};

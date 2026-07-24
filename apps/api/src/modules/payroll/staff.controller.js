import { staffService } from './staff.service.js';

export const staffController = {
  async list(req, res) {
    const result = await staffService.list(req.workspaceId, req.query);
    res.json(result);
  },

  async getById(req, res) {
    const data = await staffService.getById(req.workspaceId, req.params.id);
    res.json({ data });
  },

  async create(req, res) {
    const data = await staffService.create(req.workspaceId, req.body, { userId: req.userId });
    res.status(201).json({ data });
  },

  async update(req, res) {
    const data = await staffService.update(req.workspaceId, req.params.id, req.body);
    res.json({ data });
  },

  async remove(req, res) {
    const data = await staffService.remove(req.workspaceId, req.params.id);
    res.json({ data });
  },
};

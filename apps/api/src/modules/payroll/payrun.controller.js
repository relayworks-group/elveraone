import { payrunService } from './payrun.service.js';

export const payrunController = {
  async list(req, res) {
    const result = await payrunService.list(req.workspaceId, req.query);
    res.json(result);
  },

  async getById(req, res) {
    const row = await payrunService.getById(req.workspaceId, req.params.id);
    res.json({ data: row });
  },

  async create(req, res) {
    const row = await payrunService.create(req.workspaceId, req.userId, req.body);
    res.status(201).json({ data: row });
  },

  async update(req, res) {
    const row = await payrunService.update(req.workspaceId, req.params.id, req.body);
    res.json({ data: row });
  },

  async process(req, res) {
    const row = await payrunService.process(req.workspaceId, req.userId, req.params.id);
    res.json({ data: row });
  },

  async markPaid(req, res) {
    const row = await payrunService.markPaid(req.workspaceId, req.userId, req.params.id, req.body);
    res.json({ data: row });
  },

  async remove(req, res) {
    const result = await payrunService.remove(req.workspaceId, req.params.id);
    res.json({ data: result });
  },
};

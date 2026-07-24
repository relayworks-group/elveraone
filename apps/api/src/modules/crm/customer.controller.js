import { customerService } from './customer.service.js';

export const customerController = {
  async list(req, res) {
    const result = await customerService.list(req.workspaceId, req.query);
    res.json(result);
  },

  async getById(req, res) {
    const row = await customerService.getById(req.workspaceId, req.params.id);
    res.json({ data: row });
  },

  async create(req, res) {
    const row = await customerService.create(req.workspaceId, req.body);
    res.status(201).json({ data: row });
  },

  async update(req, res) {
    const row = await customerService.update(req.workspaceId, req.params.id, req.body);
    res.json({ data: row });
  },

  async remove(req, res) {
    const result = await customerService.remove(req.workspaceId, req.params.id);
    res.json({ data: result });
  },
};

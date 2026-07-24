import { customerService } from './customer.service.js';

export const customerController = {
  async list(req, res) {
    const result = await customerService.list(req.workspaceId, req.query);
    res.json(result);
  },

  async getById(req, res) {
    const data = await customerService.getById(req.workspaceId, req.params.id);
    res.json({ data });
  },

  async create(req, res) {
    const data = await customerService.create(req.workspaceId, req.body);
    res.status(201).json({ data });
  },

  async update(req, res) {
    const data = await customerService.update(req.workspaceId, req.params.id, req.body);
    res.json({ data });
  },

  async remove(req, res) {
    const data = await customerService.remove(req.workspaceId, req.params.id);
    res.json({ data });
  },
};

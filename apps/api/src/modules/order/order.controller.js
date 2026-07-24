import { orderService } from './order.service.js';

export const orderController = {
  async list(req, res) {
    const result = await orderService.list(req.workspaceId, req.query);
    res.json(result);
  },

  async getById(req, res) {
    const row = await orderService.getById(req.workspaceId, req.params.id);
    res.json({ data: row });
  },

  async update(req, res) {
    const row = await orderService.update(req.workspaceId, req.params.id, req.body);
    res.json({ data: row });
  },
};

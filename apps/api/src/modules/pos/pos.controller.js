import { posService } from './pos.service.js';

export const posController = {
  async createSale(req, res) {
    const data = await posService.createSale(req.workspaceId, req.body, {
      idempotencyKey: req.get('Idempotency-Key'),
      userId: req.userId,
    });
    res.status(201).json({ data });
  },

  async listSales(req, res) {
    const result = await posService.listSales(req.workspaceId, req.query);
    res.json(result);
  },

  async getSale(req, res) {
    const data = await posService.getSale(req.workspaceId, req.params.id);
    res.json({ data });
  },
};

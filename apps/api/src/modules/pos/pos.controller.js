import { posService } from './pos.service.js';

export const posController = {
  async createSale(req, res) {
    const result = await posService.createSale(req.workspaceId, req.userId, req.body);
    res.status(201).json({ data: result });
  },
};

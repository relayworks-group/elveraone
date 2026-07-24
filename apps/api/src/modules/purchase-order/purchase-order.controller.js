import { purchaseOrderService } from './purchase-order.service.js';

export const purchaseOrderController = {
  async list(req, res) {
    const result = await purchaseOrderService.list(req.workspaceId, req.query);
    res.json(result);
  },

  async getById(req, res) {
    const row = await purchaseOrderService.getById(req.workspaceId, req.params.id);
    res.json({ data: row });
  },

  async create(req, res) {
    const row = await purchaseOrderService.create(req.workspaceId, req.body);
    res.status(201).json({ data: row });
  },

  async update(req, res) {
    const row = await purchaseOrderService.update(req.workspaceId, req.params.id, req.body);
    res.json({ data: row });
  },

  async receive(req, res) {
    const row = await purchaseOrderService.receive(
      req.workspaceId,
      req.userId,
      req.params.id,
      req.body,
    );
    res.json({ data: row });
  },
};

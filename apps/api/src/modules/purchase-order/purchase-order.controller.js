import { purchaseOrderService } from './purchase-order.service.js';

export const purchaseOrderController = {
  async list(req, res) {
    const result = await purchaseOrderService.list(req.workspaceId, req.query);
    res.json(result);
  },

  async getById(req, res) {
    const data = await purchaseOrderService.getById(req.workspaceId, req.params.id);
    res.json({ data });
  },

  async create(req, res) {
    const data = await purchaseOrderService.create(req.workspaceId, req.body, { userId: req.userId });
    res.status(201).json({ data });
  },

  async update(req, res) {
    const data = await purchaseOrderService.update(req.workspaceId, req.params.id, req.body, {
      userId: req.userId,
    });
    res.json({ data });
  },

  async remove(req, res) {
    const data = await purchaseOrderService.remove(req.workspaceId, req.params.id);
    res.json({ data });
  },

  async receive(req, res) {
    const data = await purchaseOrderService.receive(req.workspaceId, req.params.id, req.body, {
      userId: req.userId,
    });
    res.json({ data });
  },
};

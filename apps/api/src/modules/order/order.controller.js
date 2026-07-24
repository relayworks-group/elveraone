import { orderService } from './order.service.js';

export const orderController = {
  async list(req, res) {
    const data = await orderService.list(req.workspaceId, {
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      channel: typeof req.query.channel === 'string' ? req.query.channel : undefined,
      cursor: typeof req.query.cursor === 'string' ? req.query.cursor : undefined,
      limit: req.query.limit,
    });
    res.json(data);
  },

  async getById(req, res) {
    const data = await orderService.getById(req.workspaceId, req.params.id);
    res.json({ data });
  },
};

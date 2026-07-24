import { payrunService } from './payrun.service.js';

export const payrunController = {
  async list(req, res) {
    const result = await payrunService.list(req.workspaceId, req.query);
    res.json(result);
  },

  async getById(req, res) {
    const data = await payrunService.getById(req.workspaceId, req.params.id);
    res.json({ data });
  },

  async create(req, res) {
    const data = await payrunService.create(req.workspaceId, req.body, { userId: req.userId });
    res.status(201).json({ data });
  },

  async update(req, res) {
    const data = await payrunService.update(req.workspaceId, req.params.id, req.body);
    res.json({ data });
  },

  async process(req, res) {
    const data = await payrunService.process(req.workspaceId, req.params.id, { userId: req.userId });
    res.json({ data });
  },

  async markPaid(req, res) {
    const data = await payrunService.markPaid(req.workspaceId, req.params.id, req.body, {
      userId: req.userId,
    });
    res.json({ data });
  },

  async lodgeStp(req, res) {
    const data = await payrunService.lodgeStp(req.workspaceId, req.params.id);
    res.json({ data });
  },
};

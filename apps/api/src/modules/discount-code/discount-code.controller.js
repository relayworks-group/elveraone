import { discountCodeService } from './discount-code.service.js';

export const discountCodeController = {
  async list(req, res) {
    const result = await discountCodeService.list(req.workspaceId, req.query);
    res.json(result);
  },

  async getById(req, res) {
    const row = await discountCodeService.getById(req.workspaceId, req.params.id);
    res.json({ data: row });
  },

  async create(req, res) {
    const row = await discountCodeService.create(req.workspaceId, req.body);
    res.status(201).json({ data: row });
  },

  async update(req, res) {
    const row = await discountCodeService.update(req.workspaceId, req.params.id, req.body);
    res.json({ data: row });
  },

  async remove(req, res) {
    const result = await discountCodeService.remove(req.workspaceId, req.params.id);
    res.json({ data: result });
  },
};

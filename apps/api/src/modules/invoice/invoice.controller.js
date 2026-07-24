import { invoiceService } from './invoice.service.js';

export const invoiceController = {
  async list(req, res) {
    const result = await invoiceService.list(req.workspaceId, req.query);
    res.json(result);
  },

  async getById(req, res) {
    const row = await invoiceService.getById(req.workspaceId, req.params.id);
    res.json({ data: row });
  },
};

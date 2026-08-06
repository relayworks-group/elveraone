import { bankAccountService } from './bank-account.service.js';

export const bankAccountController = {
  async list(req, res) {
    const result = await bankAccountService.list(req.workspaceId, req.query);
    res.json(result);
  },

  async getById(req, res) {
    const data = await bankAccountService.getById(req.workspaceId, req.params.id);
    res.json({ data });
  },

  async create(req, res) {
    const data = await bankAccountService.create(req.workspaceId, req.body);
    res.status(201).json({ data });
  },

  async update(req, res) {
    const data = await bankAccountService.update(req.workspaceId, req.params.id, req.body);
    res.json({ data });
  },

  async remove(req, res) {
    const data = await bankAccountService.remove(req.workspaceId, req.params.id);
    res.json({ data });
  },
};

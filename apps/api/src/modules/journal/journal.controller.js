import { journalService } from './journal.service.js';

export const journalController = {
  async list(req, res) {
    const result = await journalService.list(req.workspaceId, req.query);
    res.json(result);
  },

  async getById(req, res) {
    const row = await journalService.getById(req.workspaceId, req.params.id);
    res.json({ data: row });
  },

  async create(req, res) {
    const row = await journalService.createManual(req.workspaceId, req.userId, req.body);
    res.status(201).json({ data: row });
  },
};

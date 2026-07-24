import { journalService } from './journal.service.js';

export const journalController = {
  async list(req, res) {
    const result = await journalService.list(req.workspaceId, req.query);
    res.json(result);
  },

  async getById(req, res) {
    const data = await journalService.getById(req.workspaceId, req.params.id);
    res.json({ data });
  },

  async create(req, res) {
    const data = await journalService.createManual(req.workspaceId, req.body, { userId: req.userId });
    res.status(201).json({ data });
  },
};

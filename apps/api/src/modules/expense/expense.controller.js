import { expenseService } from './expense.service.js';

export const expenseController = {
  async list(req, res) {
    const result = await expenseService.list(req.workspaceId, req.query);
    res.json(result);
  },

  async getById(req, res) {
    const row = await expenseService.getById(req.workspaceId, req.params.id);
    res.json({ data: row });
  },

  async create(req, res) {
    const row = await expenseService.create(req.workspaceId, req.userId, req.body);
    res.status(201).json({ data: row });
  },

  async update(req, res) {
    const row = await expenseService.update(req.workspaceId, req.params.id, req.body);
    res.json({ data: row });
  },

  async remove(req, res) {
    const result = await expenseService.remove(req.workspaceId, req.params.id);
    res.json({ data: result });
  },
};

import { expenseService } from './expense.service.js';

export const expenseController = {
  async list(req, res) {
    const result = await expenseService.list(req.workspaceId, req.query);
    res.json(result);
  },

  async getById(req, res) {
    const data = await expenseService.getById(req.workspaceId, req.params.id);
    res.json({ data });
  },

  async create(req, res) {
    const data = await expenseService.create(req.workspaceId, req.body, { userId: req.userId });
    res.status(201).json({ data });
  },

  async update(req, res) {
    const data = await expenseService.update(req.workspaceId, req.params.id, req.body, {
      userId: req.userId,
    });
    res.json({ data });
  },

  async remove(req, res) {
    const data = await expenseService.remove(req.workspaceId, req.params.id);
    res.json({ data });
  },
};

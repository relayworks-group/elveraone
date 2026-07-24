import { interactionService } from './interaction.service.js';

export const interactionController = {
  async list(req, res) {
    const result = await interactionService.list(req.workspaceId, req.params.id, req.query);
    res.json(result);
  },

  async create(req, res) {
    const row = await interactionService.create(req.workspaceId, req.params.id, req.body, req.userId);
    res.status(201).json({ data: row });
  },
};

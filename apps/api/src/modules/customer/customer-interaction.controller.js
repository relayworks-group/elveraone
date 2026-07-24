import { customerInteractionService } from './customer-interaction.service.js';

export const customerInteractionController = {
  async list(req, res) {
    const result = await customerInteractionService.list(req.workspaceId, req.params.id, req.query);
    res.json(result);
  },

  async create(req, res) {
    const data = await customerInteractionService.create(req.workspaceId, req.params.id, req.body, {
      userId: req.userId,
    });
    res.status(201).json({ data });
  },
};

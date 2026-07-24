import { superContributionService } from './super-contribution.service.js';

export const superContributionController = {
  async list(req, res) {
    const result = await superContributionService.list(req.workspaceId, req.query);
    res.json(result);
  },

  async create(req, res) {
    const data = await superContributionService.create(req.workspaceId, req.body, { userId: req.userId });
    res.status(201).json({ data });
  },

  async markPaid(req, res) {
    const data = await superContributionService.markPaid(req.workspaceId, req.params.id, req.body, {
      userId: req.userId,
    });
    res.json({ data });
  },
};

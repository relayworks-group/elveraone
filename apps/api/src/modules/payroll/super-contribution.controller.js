import { superContributionService } from './super-contribution.service.js';

export const superContributionController = {
  async list(req, res) {
    const result = await superContributionService.list(req.workspaceId, req.query);
    res.json(result);
  },

  async create(req, res) {
    const row = await superContributionService.create(req.workspaceId, req.body);
    res.status(201).json({ data: row });
  },

  async markPaid(req, res) {
    const row = await superContributionService.markPaid(
      req.workspaceId,
      req.userId,
      req.params.id,
      req.body,
    );
    res.json({ data: row });
  },
};

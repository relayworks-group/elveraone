import { campaignService } from './campaign.service.js';

export const campaignController = {
  async list(req, res) {
    const result = await campaignService.list(req.workspaceId, req.query);
    res.json(result);
  },

  async getById(req, res) {
    const row = await campaignService.getById(req.workspaceId, req.params.id);
    res.json({ data: row });
  },

  async create(req, res) {
    const row = await campaignService.create(req.workspaceId, req.body, { userId: req.userId });
    res.status(201).json({ data: row });
  },

  async update(req, res) {
    const row = await campaignService.update(req.workspaceId, req.params.id, req.body);
    res.json({ data: row });
  },

  async remove(req, res) {
    const result = await campaignService.remove(req.workspaceId, req.params.id);
    res.json({ data: result });
  },

  async send(req, res) {
    const row = await campaignService.send(req.workspaceId, req.params.id);
    res.status(202).json({ data: row });
  },
};

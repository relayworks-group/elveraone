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
    const row = await campaignService.create(req.workspaceId, req.body);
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
    const result = await campaignService.send(req.workspaceId, req.params.id, req.body || {});
    res.json({ data: result });
  },

  async listSends(req, res) {
    const result = await campaignService.listSends(req.workspaceId, req.params.id, req.query);
    res.json(result);
  },
};

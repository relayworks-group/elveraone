import { variationService } from './variation.service.js';

export const variationController = {
  async list(req, res) {
    const variations = await variationService.list(req.workspaceId, req.params.id);
    res.json({ data: variations });
  },

  async getById(req, res) {
    const variation = await variationService.getById(req.workspaceId, req.params.id, req.params.variationId);
    res.json({ data: variation });
  },

  async create(req, res) {
    const variation = await variationService.create(req.workspaceId, req.params.id, req.body);
    res.status(201).json({ data: variation });
  },

  async update(req, res) {
    const variation = await variationService.update(
      req.workspaceId,
      req.params.id,
      req.params.variationId,
      req.body,
    );
    res.json({ data: variation });
  },

  async remove(req, res) {
    const result = await variationService.remove(req.workspaceId, req.params.id, req.params.variationId);
    res.json({ data: result });
  },
};

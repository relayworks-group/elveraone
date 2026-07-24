import { mediaService } from './media.service.js';

export const mediaController = {
  async list(req, res) {
    const data = await mediaService.list(req.workspaceId, req.query);
    res.json({ data });
  },

  async create(req, res) {
    const data = await mediaService.create(req.workspaceId, req.body);
    res.status(201).json({ data });
  },

  async update(req, res) {
    const data = await mediaService.update(req.workspaceId, req.params.id, req.body);
    res.json({ data });
  },

  async remove(req, res) {
    const data = await mediaService.remove(req.workspaceId, req.params.id);
    res.json({ data });
  },
};

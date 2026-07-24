import { segmentService } from './segment.service.js';

export const segmentController = {
  async list(req, res) {
    const result = await segmentService.list(req.workspaceId, req.query);
    res.json(result);
  },

  async getById(req, res) {
    const row = await segmentService.getById(req.workspaceId, req.params.id);
    res.json({ data: row });
  },

  async create(req, res) {
    const row = await segmentService.create(req.workspaceId, req.body);
    res.status(201).json({ data: row });
  },

  async update(req, res) {
    const row = await segmentService.update(req.workspaceId, req.params.id, req.body);
    res.json({ data: row });
  },

  async remove(req, res) {
    const result = await segmentService.remove(req.workspaceId, req.params.id);
    res.json({ data: result });
  },

  async preview(req, res) {
    const result = await segmentService.previewCount(req.workspaceId, req.params.id);
    res.json({ data: result });
  },

  async listMembers(req, res) {
    const rows = await segmentService.listMembers(req.workspaceId, req.params.id);
    res.json({ data: rows });
  },

  async addMembers(req, res) {
    const result = await segmentService.addMembers(req.workspaceId, req.params.id, req.body.customer_ids);
    res.status(201).json({ data: result });
  },

  async removeMembers(req, res) {
    const result = await segmentService.removeMembers(req.workspaceId, req.params.id, req.body.customer_ids);
    res.json({ data: result });
  },
};

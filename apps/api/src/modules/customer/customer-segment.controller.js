import { customerSegmentService } from './customer-segment.service.js';

export const customerSegmentController = {
  async list(req, res) {
    const result = await customerSegmentService.list(req.workspaceId, req.query);
    res.json(result);
  },

  async getById(req, res) {
    const data = await customerSegmentService.getById(req.workspaceId, req.params.id);
    res.json({ data });
  },

  async create(req, res) {
    const data = await customerSegmentService.create(req.workspaceId, req.body, {
      userId: req.userId,
    });
    res.status(201).json({ data });
  },

  async update(req, res) {
    const data = await customerSegmentService.update(req.workspaceId, req.params.id, req.body);
    res.json({ data });
  },

  async remove(req, res) {
    const data = await customerSegmentService.remove(req.workspaceId, req.params.id);
    res.json({ data });
  },

  // ── Preview ──
  // POST body: a raw criteria object. Used by the segment editor to
  // count + sample the audience before saving. Doesn't write anything.
  async preview(req, res) {
    const result = await customerSegmentService.preview(req.workspaceId, req.body, {
      limit: 20,
    });
    res.json({ data: result });
  },

  // ── Static membership ──
  async listMembers(req, res) {
    const result = await customerSegmentService.listMembers(req.workspaceId, req.params.id, req.query);
    res.json(result);
  },

  async addMembers(req, res) {
    const data = await customerSegmentService.addMembers(
      req.workspaceId,
      req.params.id,
      req.body.customer_ids,
    );
    res.json({ data });
  },

  async removeMembers(req, res) {
    const data = await customerSegmentService.removeMembers(
      req.workspaceId,
      req.params.id,
      req.body.customer_ids,
    );
    res.json({ data });
  },
};

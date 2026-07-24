import { storePageService } from './store-page.service.js';

export const storePageController = {
  async list(req, res) {
    const result = await storePageService.list(req.workspaceId, req.query);
    res.json(result);
  },

  async getById(req, res) {
    const row = await storePageService.getById(req.workspaceId, req.params.id);
    res.json({ data: row });
  },

  async create(req, res) {
    const row = await storePageService.create(req.workspaceId, req.body);
    res.status(201).json({ data: row });
  },

  async update(req, res) {
    const row = await storePageService.update(req.workspaceId, req.params.id, req.body);
    res.json({ data: row });
  },

  async remove(req, res) {
    const result = await storePageService.remove(req.workspaceId, req.params.id);
    res.json({ data: result });
  },

  async appendBlock(req, res) {
    const result = await storePageService.appendBlock(req.workspaceId, req.params.id, req.body);
    res.status(201).json({ data: result });
  },

  async updateBlock(req, res) {
    const result = await storePageService.updateBlock(
      req.workspaceId,
      req.params.id,
      req.params.blockId,
      req.body,
    );
    res.json({ data: result });
  },

  async removeBlock(req, res) {
    const result = await storePageService.removeBlock(req.workspaceId, req.params.id, req.params.blockId);
    res.json({ data: result });
  },

  async reorderBlocks(req, res) {
    const row = await storePageService.reorderBlocks(req.workspaceId, req.params.id, req.body.block_ids);
    res.json({ data: row });
  },

  // ─── Versions ─────────────────────────────────────────────────────
  async listVersions(req, res) {
    const result = await storePageService.listVersions(req.workspaceId, req.params.id);
    res.json(result);
  },

  async createVersion(req, res) {
    const row = await storePageService.createVersion(req.workspaceId, req.params.id, req.body);
    res.status(201).json({ data: row });
  },

  async updateVersion(req, res) {
    const row = await storePageService.updateVersion(
      req.workspaceId,
      req.params.id,
      req.params.vid,
      req.body,
    );
    res.json({ data: row });
  },

  async publishVersion(req, res) {
    const result = await storePageService.publishVersion(req.workspaceId, req.params.id, req.params.vid);
    res.json({ data: result });
  },

  async deleteVersion(req, res) {
    const result = await storePageService.deleteVersion(req.workspaceId, req.params.id, req.params.vid);
    res.json({ data: result });
  },
};

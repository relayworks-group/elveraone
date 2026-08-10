import { savedSectionService } from './saved-section.service.js';

export const savedSectionController = {
  async list(req, res) {
    const result = await savedSectionService.list(req.workspaceId, req.query);
    res.json(result);
  },

  async create(req, res) {
    const row = await savedSectionService.create(req.workspaceId, req.body);
    res.status(201).json({ data: row });
  },

  async rename(req, res) {
    const row = await savedSectionService.rename(req.workspaceId, req.params.id, req.body);
    res.json({ data: row });
  },

  async remove(req, res) {
    const result = await savedSectionService.remove(req.workspaceId, req.params.id);
    res.json({ data: result });
  },

  // Returns a freshly-cloned, insertable copy — the editor drops it into
  // its working document and saves it with the rest of the page.
  async instantiate(req, res) {
    const section = await savedSectionService.instantiate(req.workspaceId, req.params.id);
    res.json({ data: section });
  },
};

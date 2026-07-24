import { categoryService } from './category.service.js';

export const categoryController = {
  async list(req, res) {
    const data = await categoryService.list(req.workspaceId, req.query);
    res.json({ data });
  },

  async create(req, res) {
    const data = await categoryService.create(req.workspaceId, req.body);
    res.status(201).json({ data });
  },

  async update(req, res) {
    const data = await categoryService.update(req.workspaceId, req.params.id, req.body);
    res.json({ data });
  },

  async remove(req, res) {
    const data = await categoryService.remove(req.workspaceId, req.params.id);
    res.json({ data });
  },
};

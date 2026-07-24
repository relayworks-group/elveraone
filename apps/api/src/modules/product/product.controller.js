import { productService } from './product.service.js';

export const productController = {
  async list(req, res) {
    const result = await productService.list(req.workspaceId, req.query);
    res.json(result);
  },

  async getById(req, res) {
    const product = await productService.getById(req.workspaceId, req.params.id);
    res.json({ data: product });
  },

  async create(req, res) {
    const product = await productService.create(req.workspaceId, req.body);
    res.status(201).json({ data: product });
  },

  async update(req, res) {
    const product = await productService.update(req.workspaceId, req.params.id, req.body);
    res.json({ data: product });
  },

  async remove(req, res) {
    const result = await productService.remove(req.workspaceId, req.params.id);
    res.json({ data: result });
  },
};

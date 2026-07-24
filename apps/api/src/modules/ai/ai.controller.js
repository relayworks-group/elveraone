import { aiService } from './ai.service.js';

export const aiController = {
  async productCopy(req, res) {
    const result = await aiService.generateProductCopy(req.workspaceId, req.body);
    res.json({ data: result });
  },

  async storefrontEdit(req, res) {
    const data = await aiService.storefrontEdit(req.workspaceId, req.body);
    res.json({ data });
  },

  async usage(req, res) {
    const data = await aiService.usage(req.workspaceId);
    res.json({ data });
  },
};

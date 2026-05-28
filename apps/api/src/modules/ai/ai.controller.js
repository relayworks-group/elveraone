import { aiService } from './ai.service.js';

export const aiController = {
  async productCopy(req, res) {
    const result = await aiService.generateProductCopy(req.body);
    res.json({ data: result });
  },
};

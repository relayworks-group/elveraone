import { inventoryService } from './inventory.service.js';

export const inventoryController = {
  async list(req, res) {
    const result = await inventoryService.list(req.workspaceId, req.query);
    res.json(result);
  },
};

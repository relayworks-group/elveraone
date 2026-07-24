import { storeSettingsService } from './store-settings.service.js';

export const storeSettingsController = {
  async get(req, res) {
    const row = await storeSettingsService.get(req.workspaceId);
    res.json({ data: row });
  },

  async update(req, res) {
    const row = await storeSettingsService.update(req.workspaceId, req.body);
    res.json({ data: row });
  },
};

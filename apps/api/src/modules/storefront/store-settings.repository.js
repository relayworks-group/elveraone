import { db } from '../../db/models/index.js';

const { StoreSettings } = db;

export const storeSettingsRepository = {
  async findByWorkspace(workspaceId) {
    return StoreSettings.findOne({ where: { workspace_id: workspaceId } });
  },

  async create(data) {
    return StoreSettings.create(data);
  },

  async update(workspaceId, data) {
    const [count] = await StoreSettings.update(data, { where: { workspace_id: workspaceId } });
    return count > 0;
  },
};

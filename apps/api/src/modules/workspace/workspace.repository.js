import { db } from '../../db/models/index.js';

const { Workspace, WorkspaceMember, BusinessSettings, User } = db;

export const workspaceRepository = {
  async findBySlug(slug) {
    return Workspace.findOne({ where: { slug } });
  },

  async findById(id) {
    return Workspace.findByPk(id, {
      include: [{ model: BusinessSettings, as: 'businessSettings' }],
    });
  },

  /**
   * Create workspace + owner membership + business settings in a single transaction.
   * Returns the created workspace.
   */
  async createWithOwner({ workspaceData, memberData, settingsData, userId, transaction }) {
    const workspace = await Workspace.create(workspaceData, { transaction });

    await WorkspaceMember.create(memberData, { transaction });

    await BusinessSettings.create(settingsData, { transaction });

    await User.update(
      { current_workspace_id: workspace.id },
      { where: { id: userId }, transaction }
    );

    return workspace;
  },

  async findMembership(workspaceId, userId) {
    return WorkspaceMember.findOne({
      where: { workspace_id: workspaceId, user_id: userId },
    });
  },

  async updateCurrentWorkspace(userId, workspaceId) {
    await User.update(
      { current_workspace_id: workspaceId },
      { where: { id: userId } }
    );
  },

  async listByUserId(userId) {
    return Workspace.findAll({
      include: [{
        model: WorkspaceMember,
        where: { user_id: userId },
        attributes: ['role'],
      }, {
        model: BusinessSettings,
        as: 'businessSettings',
        attributes: ['business_name', 'currency', 'timezone'],
      }],
    });
  },
};

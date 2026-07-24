import { Op } from 'sequelize';
import { db } from '../../db/models/index.js';

const { Workspace, WorkspaceMember, BusinessSettings, User, WorkspaceInvite } = db;

export const workspaceRepository = {
  async findBySlug(slug) {
    return Workspace.findOne({ where: { slug } });
  },

  async findById(id) {
    return Workspace.findByPk(id, {
      include: [{ model: BusinessSettings, as: 'businessSettings' }],
    });
  },

  async createWithOwner({ workspaceData, memberData, settingsData, userId, transaction }) {
    const workspace = await Workspace.create(workspaceData, { transaction });
    await WorkspaceMember.create(memberData, { transaction });
    await BusinessSettings.create(settingsData, { transaction });
    await User.update({ current_workspace_id: workspace.id }, { where: { id: userId }, transaction });
    return workspace;
  },

  async findMembership(workspaceId, userId) {
    return WorkspaceMember.findOne({
      where: { workspace_id: workspaceId, user_id: userId },
    });
  },

  async updateCurrentWorkspace(userId, workspaceId) {
    await User.update({ current_workspace_id: workspaceId }, { where: { id: userId } });
  },

  async updateWorkspace(workspaceId, fields) {
    const allowed = {};
    if (fields.logo_url === null || typeof fields.logo_url === 'string') {
      allowed.logo_url = fields.logo_url;
    }
    if (Object.keys(allowed).length === 0) return false;
    const [count] = await Workspace.update(allowed, { where: { id: workspaceId } });
    return count > 0;
  },

  async listByUserId(userId) {
    return Workspace.findAll({
      include: [
        {
          model: WorkspaceMember,
          where: { user_id: userId },
          attributes: ['role'],
        },
        {
          model: BusinessSettings,
          as: 'businessSettings',
          attributes: ['business_name', 'currency', 'timezone'],
        },
      ],
    });
  },

  // ─── Business Settings ───

  async getBusinessSettings(workspaceId) {
    return BusinessSettings.findOne({ where: { workspace_id: workspaceId } });
  },

  async updateBusinessSettings(workspaceId, data) {
    const [count] = await BusinessSettings.update(data, {
      where: { workspace_id: workspaceId },
    });
    return count > 0;
  },

  // ─── Members ───

  async listMembers(workspaceId) {
    return WorkspaceMember.findAll({
      where: { workspace_id: workspaceId },
      include: [
        {
          model: User,
          attributes: ['id', 'email', 'name'],
        },
      ],
      order: [['created_at', 'ASC']],
    });
  },

  async updateMemberRole(memberId, workspaceId, role) {
    const [count] = await WorkspaceMember.update(
      { role },
      { where: { id: memberId, workspace_id: workspaceId } },
    );
    return count > 0;
  },

  async removeMember(memberId, workspaceId) {
    return WorkspaceMember.destroy({
      where: { id: memberId, workspace_id: workspaceId },
    });
  },

  async addMember({ id, workspaceId, userId, role, transaction }) {
    return WorkspaceMember.create({ id, workspace_id: workspaceId, user_id: userId, role }, { transaction });
  },

  async countOwners(workspaceId) {
    return WorkspaceMember.count({
      where: { workspace_id: workspaceId, role: 'owner' },
    });
  },

  // ─── Invites ───

  async findPendingInvite(workspaceId, email) {
    return WorkspaceInvite.findOne({
      where: {
        workspace_id: workspaceId,
        email,
        status: 'pending',
        expires_at: { [Op.gt]: new Date() },
      },
    });
  },

  async createInvite(data) {
    return WorkspaceInvite.create(data);
  },

  async findInviteByToken(token) {
    return WorkspaceInvite.findOne({
      where: { token, status: 'pending' },
      include: [{ model: Workspace, attributes: ['id', 'name', 'slug'] }],
    });
  },

  async markInviteAccepted(inviteId, transaction) {
    await WorkspaceInvite.update({ status: 'accepted' }, { where: { id: inviteId }, transaction });
  },

  async listInvites(workspaceId) {
    return WorkspaceInvite.findAll({
      where: { workspace_id: workspaceId, status: 'pending', expires_at: { [Op.gt]: new Date() } },
      include: [{ model: User, as: 'inviter', attributes: ['id', 'name'] }],
      order: [['created_at', 'DESC']],
    });
  },
};

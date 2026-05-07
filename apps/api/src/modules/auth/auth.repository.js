import { db } from '../../db/models/index.js';

const { User, WorkspaceMember, Workspace } = db;

export const authRepository = {
  async findByEmail(email) {
    return User.findOne({ where: { email } });
  },

  async findById(id) {
    return User.findByPk(id);
  },

  async create({ id, email, password_hash, name }) {
    return User.create({ id, email, password_hash, name });
  },

  async markEmailVerified(userId) {
    const [count] = await User.update(
      { email_verified_at: new Date() },
      { where: { id: userId, email_verified_at: null } }
    );
    return count > 0;
  },

  async updatePasswordHash(userId, password_hash) {
    const [count] = await User.update(
      { password_hash },
      { where: { id: userId } }
    );
    return count > 0;
  },

  async findByIdWithMemberships(userId) {
    return User.findByPk(userId, {
      attributes: ['id', 'email', 'name', 'email_verified_at', 'current_workspace_id', 'created_at'],
      include: [{
        model: WorkspaceMember,
        as: 'memberships',
        attributes: ['id', 'workspace_id', 'role', 'created_at'],
        where: { deleted_at: null },
        required: false,
        include: [{
          model: Workspace,
          attributes: ['id', 'name', 'slug', 'plan', 'subscription_status', 'trial_ends_at'],
        }],
      }],
    });
  },
};

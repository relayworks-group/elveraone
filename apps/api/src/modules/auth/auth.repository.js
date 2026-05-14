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
      { where: { id: userId, email_verified_at: null } },
    );
    return count > 0;
  },

  async updatePasswordHash(userId, password_hash) {
    const [count] = await User.update({ password_hash }, { where: { id: userId } });
    return count > 0;
  },

  async updateMfaSecret(userId, secret) {
    await User.update({ mfa_secret: secret }, { where: { id: userId } });
  },

  async updateMfaRecoveryCodes(userId, codes) {
    await User.update({ mfa_recovery_codes: codes }, { where: { id: userId } });
  },

  async enableMfa(userId, recoveryCodes) {
    await User.update({ mfa_enabled: true, mfa_recovery_codes: recoveryCodes }, { where: { id: userId } });
  },

  async disableMfa(userId) {
    await User.update(
      { mfa_enabled: false, mfa_secret: null, mfa_recovery_codes: null },
      { where: { id: userId } },
    );
  },

  async updateProfile(userId, fields) {
    const allowed = {};
    if (typeof fields.name === 'string') allowed.name = fields.name;
    if (fields.avatar_url === null || typeof fields.avatar_url === 'string') {
      allowed.avatar_url = fields.avatar_url;
    }
    if (Object.keys(allowed).length === 0) return false;
    const [count] = await User.update(allowed, { where: { id: userId } });
    return count > 0;
  },

  async getNotificationPreferences(userId) {
    const user = await User.findByPk(userId, { attributes: ['notification_preferences'] });
    return user?.notification_preferences || null;
  },

  async setNotificationPreferences(userId, preferences) {
    await User.update({ notification_preferences: preferences }, { where: { id: userId } });
  },

  async findByIdWithMemberships(userId) {
    return User.findByPk(userId, {
      attributes: [
        'id',
        'email',
        'name',
        'email_verified_at',
        'mfa_enabled',
        'current_workspace_id',
        'created_at',
        'avatar_url',
      ],
      include: [
        {
          model: WorkspaceMember,
          as: 'memberships',
          attributes: ['id', 'workspace_id', 'role', 'created_at'],
          where: { deleted_at: null },
          required: false,
          include: [
            {
              model: Workspace,
              attributes: [
                'id',
                'name',
                'slug',
                'plan',
                'subscription_status',
                'trial_ends_at',
                'logo_url',
              ],
            },
          ],
        },
      ],
    });
  },
};

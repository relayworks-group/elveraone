'use strict';

/**
 * Staff members (Jira 9.1). Sensitive PII — TFN and bank BSB/account — is
 * stored encrypted at the column level (AES-256-GCM, per-workspace key; see
 * src/lib/crypto.js). Alongside each encrypted column we keep a short plaintext
 * hint (last 3/4 digits) so lists can show a masked value without decrypting.
 * Full values are decrypted server-side only for payment-file generation.
 *
 * Forward-only.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('staff_members', {
      id: { type: Sequelize.CHAR(26), primaryKey: true },
      workspace_id: { type: Sequelize.CHAR(26), allowNull: false },
      name: { type: Sequelize.STRING(255), allowNull: false },
      email: { type: Sequelize.STRING(255), allowNull: true },
      phone: { type: Sequelize.STRING(64), allowNull: true },
      job_title: { type: Sequelize.STRING(120), allowNull: true },
      pay_basis: { type: Sequelize.ENUM('salary', 'hourly'), allowNull: false, defaultValue: 'salary' },
      // Annual salary (basis=salary) or hourly rate (basis=hourly).
      pay_rate: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      // Hours per pay period — used to gross up hourly staff.
      standard_hours: { type: Sequelize.DECIMAL(6, 2), allowNull: true },
      pay_frequency: {
        type: Sequelize.ENUM('weekly', 'fortnightly', 'monthly'),
        allowNull: false,
        defaultValue: 'fortnightly',
      },
      super_fund_name: { type: Sequelize.STRING(120), allowNull: true },
      super_member_number: { type: Sequelize.STRING(64), allowNull: true },
      // Per-staff super % override; null = use the system default rate.
      super_rate: { type: Sequelize.DECIMAL(5, 2), allowNull: true },
      start_date: { type: Sequelize.DATEONLY, allowNull: true },
      status: { type: Sequelize.ENUM('active', 'inactive'), allowNull: false, defaultValue: 'active' },
      // ── Encrypted PII + masked display hints ──
      tfn_encrypted: { type: Sequelize.TEXT, allowNull: true },
      tfn_last3: { type: Sequelize.STRING(3), allowNull: true },
      bank_bsb_encrypted: { type: Sequelize.TEXT, allowNull: true },
      bank_bsb_last3: { type: Sequelize.STRING(3), allowNull: true },
      bank_account_encrypted: { type: Sequelize.TEXT, allowNull: true },
      bank_account_last4: { type: Sequelize.STRING(4), allowNull: true },
      created_by_user_id: { type: Sequelize.CHAR(26), allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
      deleted_at: { type: Sequelize.DATE, allowNull: true },
    });
    await queryInterface.addIndex('staff_members', ['workspace_id', 'status'], {
      name: 'staff_members_workspace_status_idx',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('staff_members');
  },
};

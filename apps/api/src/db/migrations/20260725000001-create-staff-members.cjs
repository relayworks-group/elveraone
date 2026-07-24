'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('staff_members', {
      id: { type: Sequelize.CHAR(26), primaryKey: true, allowNull: false },
      workspace_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        references: { model: 'workspaces', key: 'id' },
        onDelete: 'CASCADE',
      },
      first_name: { type: Sequelize.STRING(100), allowNull: false },
      last_name: { type: Sequelize.STRING(100), allowNull: false },
      email: { type: Sequelize.STRING(255), allowNull: true },
      phone: { type: Sequelize.STRING(40), allowNull: true },
      employment_type: {
        type: Sequelize.ENUM('full_time', 'part_time', 'casual'),
        allowNull: false,
        defaultValue: 'full_time',
      },
      pay_basis: {
        type: Sequelize.ENUM('hourly', 'salary'),
        allowNull: false,
        defaultValue: 'salary',
      },
      pay_rate: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      standard_hours: { type: Sequelize.DECIMAL(8, 2), allowNull: false, defaultValue: 0 },
      tax_scale: {
        type: Sequelize.ENUM('1', '2', '3', '4'),
        allowNull: false,
        defaultValue: '2',
      },
      claims_tax_free_threshold: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      has_help_debt: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      super_rate: { type: Sequelize.DECIMAL(5, 4), allowNull: false, defaultValue: 0.12 },
      super_fund_name: { type: Sequelize.STRING(255), allowNull: true },
      super_member_number: { type: Sequelize.STRING(100), allowNull: true },
      // Encrypted PII (AES-256-GCM ciphertext strings).
      tfn_encrypted: { type: Sequelize.TEXT, allowNull: true },
      bank_bsb_encrypted: { type: Sequelize.TEXT, allowNull: true },
      bank_account_encrypted: { type: Sequelize.TEXT, allowNull: true },
      bank_account_name: { type: Sequelize.STRING(255), allowNull: true },
      start_date: { type: Sequelize.DATEONLY, allowNull: true },
      end_date: { type: Sequelize.DATEONLY, allowNull: true },
      is_active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      created_at: {
        type: Sequelize.DATE(6),
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(6)'),
      },
      updated_at: {
        type: Sequelize.DATE(6),
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6)'),
      },
      deleted_at: { type: Sequelize.DATE(6), allowNull: true },
    });

    await queryInterface.addIndex('staff_members', ['workspace_id', 'created_at'], {
      name: 'staff_members_workspace_created_idx',
    });
    await queryInterface.addIndex('staff_members', ['workspace_id', 'is_active'], {
      name: 'staff_members_workspace_active_idx',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('staff_members');
  },
};

'use strict';

/**
 * Per-workspace, per-day LLM token accounting (Jira 10.1). One row per
 * (workspace, UTC date); the AI services increment total_tokens after each
 * call and refuse further calls once the daily budget is reached. The UNIQUE
 * constraint lets us upsert-increment atomically.
 *
 * Forward-only.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('ai_usage', {
      id: { type: Sequelize.CHAR(26), primaryKey: true },
      workspace_id: { type: Sequelize.CHAR(26), allowNull: false },
      usage_date: { type: Sequelize.DATEONLY, allowNull: false },
      total_tokens: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
      calls: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addConstraint('ai_usage', {
      type: 'unique',
      fields: ['workspace_id', 'usage_date'],
      name: 'ai_usage_workspace_date_unique',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('ai_usage');
  },
};

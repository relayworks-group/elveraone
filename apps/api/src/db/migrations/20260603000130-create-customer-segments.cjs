'use strict';

/**
 * Customer segments (Jira 6.x).
 *
 * Two kinds, distinguished by `type`:
 *
 *  - 'criteria' — a saved query (JSON DSL in `criteria` column). Members
 *    are NOT persisted; the segment's membership is computed at send
 *    time by `customerSegmentService.evaluate`. This is the right shape
 *    for "All VIPs" / "Wholesale at-risk" — the audience drifts with
 *    customer data and you don't want it stale.
 *
 *  - 'static' — an explicit member list maintained via
 *    `customer_segment_members`. The right shape for one-off blasts
 *    ("January promo recipients") where you need a stable snapshot.
 *
 * `criteria` is non-null only when type='criteria'; the service-layer
 * validation enforces this. Keeping it nullable lets MySQL store a
 * tiny row for static segments instead of forcing an empty JSON blob.
 *
 * Forward-only.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.query(
      'DROP TABLE IF EXISTS `customer_segment_members`;',
    );
    await queryInterface.sequelize.query(
      'DROP TABLE IF EXISTS `customer_segments`;',
    );

    await queryInterface.createTable('customer_segments', {
      id: { type: Sequelize.CHAR(26), primaryKey: true },
      workspace_id: { type: Sequelize.CHAR(26), allowNull: false },
      name: { type: Sequelize.STRING(120), allowNull: false },
      description: { type: Sequelize.STRING(255), allowNull: true },
      color: { type: Sequelize.STRING(9), allowNull: true },
      type: {
        type: Sequelize.ENUM('criteria', 'static'),
        allowNull: false,
        defaultValue: 'criteria',
      },
      criteria: { type: Sequelize.JSON, allowNull: true },
      created_by_user_id: { type: Sequelize.CHAR(26), allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });

    await queryInterface.addIndex('customer_segments', ['workspace_id', 'name'], {
      name: 'customer_segments_workspace_name_idx',
    });
    await queryInterface.addConstraint('customer_segments', {
      type: 'unique',
      fields: ['workspace_id', 'name'],
      name: 'customer_segments_workspace_name_unique',
    });


    await queryInterface.createTable('customer_segment_members', {
      segment_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        primaryKey: true,
        references: { model: 'customer_segments', key: 'id' },
        onDelete: 'CASCADE',
      },
      customer_id: {
        type: Sequelize.CHAR(26),
        allowNull: false,
        primaryKey: true,
        references: { model: 'customers', key: 'id' },
        onDelete: 'CASCADE',
      },
      workspace_id: { type: Sequelize.CHAR(26), allowNull: false },
      added_at: { type: Sequelize.DATE, allowNull: false },
    });

    // Reverse-lookup index — "what segments is this customer in?"
    await queryInterface.addIndex(
      'customer_segment_members',
      ['workspace_id', 'customer_id'],
      { name: 'customer_segment_members_workspace_customer_idx' },
    );
  },

  async down(queryInterface) {
    await queryInterface.dropTable('customer_segment_members');
    await queryInterface.dropTable('customer_segments');
  },
};

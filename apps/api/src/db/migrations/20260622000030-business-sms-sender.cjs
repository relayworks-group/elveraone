'use strict';

/**
 * Per-workspace SMS sender (Twilio alphanumeric id or +61 number). When
 * set, campaign SMS is sent From this id and an inbound STOP to this number
 * is attributed to — and scoped to — the owning workspace. Null = the
 * workspace uses the platform-wide shared sender (TWILIO_SENDER_ID).
 *
 * Forward-only.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('business_settings', 'sms_sender_id', {
      type: Sequelize.STRING(32),
      allowNull: true,
    });
    // Lookup for inbound STOP attribution (To-number → workspace).
    await queryInterface.addIndex('business_settings', ['sms_sender_id'], {
      name: 'business_settings_sms_sender_idx',
    });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('business_settings', 'business_settings_sms_sender_idx');
    await queryInterface.removeColumn('business_settings', 'sms_sender_id');
  },
};

'use strict';

// Adds the `all_customers` value to campaigns.trigger — a one-off broadcast to
// every consented customer (ignores any segment). MySQL enforces ENUM at the
// column level, so the set of allowed values must be widened here.

const WITH =
  "ENUM('manual','all_customers','new_customer','first_order','order_confirmation','post_purchase','abandoned_cart','inactive')";
const WITHOUT =
  "ENUM('manual','new_customer','first_order','order_confirmation','post_purchase','abandoned_cart','inactive')";

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(
      `ALTER TABLE campaigns MODIFY COLUMN \`trigger\` ${WITH} NOT NULL DEFAULT 'manual'`,
    );
  },

  async down(queryInterface) {
    // Collapse the new value to 'manual' before narrowing the enum, or the
    // ALTER would fail on any existing all_customers rows.
    await queryInterface.sequelize.query(
      "UPDATE campaigns SET `trigger` = 'manual' WHERE `trigger` = 'all_customers'",
    );
    await queryInterface.sequelize.query(
      `ALTER TABLE campaigns MODIFY COLUMN \`trigger\` ${WITHOUT} NOT NULL DEFAULT 'manual'`,
    );
  },
};

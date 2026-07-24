'use strict';

/**
 * Combinability rules — replace the boolean `combinable` with a richer model:
 *
 *   combine_mode = 'none'    → cannot be applied with any other discount
 *   combine_mode = 'all'     → stacks with any other combinable discount
 *   combine_mode = 'except'  → stacks with any other code EXCEPT those listed
 *                              in excluded_code_ids
 *
 * Backfill: existing rows map combinable=true → 'all', combinable=false →
 * 'none'. The old boolean column is kept for back-compat (queries still see
 * it via combine_mode!=='none' once the API derives it on write). It can
 * be dropped in a later cleanup once nothing reads it.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('discount_codes', 'combine_mode', {
      type: Sequelize.STRING(20),
      allowNull: false,
      defaultValue: 'none',
    });
    await queryInterface.addColumn('discount_codes', 'excluded_code_ids', {
      type: Sequelize.JSON,
      allowNull: true,
      defaultValue: null,
    });

    // Backfill from the legacy boolean. Existing 'true' rows → 'all'.
    await queryInterface.sequelize.query(
      `UPDATE discount_codes
         SET combine_mode = CASE WHEN combinable = 1 THEN 'all' ELSE 'none' END
       WHERE deleted_at IS NULL`,
    );
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('discount_codes', 'excluded_code_ids');
    await queryInterface.removeColumn('discount_codes', 'combine_mode');
  },
};

'use strict';

/**
 * INV-106 — replace the 3 starter invoice designs with the 6-template design
 * pack (Editorial · Corporate · Minimal · Bold · Sidebar · Premium). Existing
 * values are mapped: classic → corporate, modern → editorial, minimal stays.
 *
 * MySQL ENUM change is done as widen → remap → narrow so no row is ever
 * invalid mid-migration. Forward-only.
 */
const FINAL = "ENUM('editorial','corporate','minimal','bold','sidebar','premium') NOT NULL DEFAULT 'editorial'";
const SUPERSET =
  "ENUM('classic','modern','minimal','editorial','corporate','bold','sidebar','premium') NOT NULL DEFAULT 'editorial'";
const OLD = "ENUM('classic','modern','minimal') NOT NULL DEFAULT 'classic'";

module.exports = {
  async up(queryInterface) {
    const q = queryInterface.sequelize;
    await q.query(`ALTER TABLE business_settings MODIFY invoice_template ${SUPERSET}`);
    await q.query("UPDATE business_settings SET invoice_template='corporate' WHERE invoice_template='classic'");
    await q.query("UPDATE business_settings SET invoice_template='editorial' WHERE invoice_template='modern'");
    await q.query(`ALTER TABLE business_settings MODIFY invoice_template ${FINAL}`);
  },

  async down(queryInterface) {
    const q = queryInterface.sequelize;
    await q.query(`ALTER TABLE business_settings MODIFY invoice_template ${SUPERSET}`);
    await q.query("UPDATE business_settings SET invoice_template='classic' WHERE invoice_template IN ('corporate','bold','sidebar')");
    await q.query("UPDATE business_settings SET invoice_template='modern' WHERE invoice_template IN ('editorial','premium')");
    await q.query(`ALTER TABLE business_settings MODIFY invoice_template ${OLD}`);
  },
};

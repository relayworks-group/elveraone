// Re-encrypt every column-encrypted value under the CURRENT master key.
//
// Step 2 of a master-key rotation (see infra/runbooks/rotate-secrets.md). Reads
// use the current key and fall back to MASTER_ENCRYPTION_KEY_PREVIOUS, so this
// migrates rows written under the old key without downtime. Idempotent — a row
// already on the current key is simply re-encrypted with a fresh IV.
//
// Both keys must be set in the environment when this runs:
//   MASTER_ENCRYPTION_KEY=<new>  MASTER_ENCRYPTION_KEY_PREVIOUS=<old>
//
// Run (env selects the DB):
//   cd apps/api && NODE_ENV=staging node scripts/reencrypt-columns.mjs
import '../src/env.js';
import { db } from '../src/db/models/index.js';
import { sequelize } from '../src/db/connection.js';
import { reencryptField } from '../src/lib/crypto.js';

const { StaffMember, BasiqConnection, PlaidConnection } = db;

// Every encrypted column in the schema, with the model that owns it. Adding a
// new encrypted column? Add it here too, or a rotation will strand it.
const TARGETS = [
  {
    model: StaffMember,
    label: 'staff_members',
    columns: ['tfn_encrypted', 'bank_bsb_encrypted', 'bank_account_encrypted'],
  },
  { model: BasiqConnection, label: 'basiq_connections', columns: ['token_encrypted'] },
  { model: PlaidConnection, label: 'plaid_connections', columns: ['access_token_encrypted'] },
];

const BATCH = 200;

let migrated = 0;
let skipped = 0;
const failures = [];

for (const { model, label, columns } of TARGETS) {
  let offset = 0;
  for (;;) {
    const rows = await model.findAll({
      attributes: ['id', 'workspace_id', ...columns],
      order: [['id', 'ASC']],
      limit: BATCH,
      offset,
      // Soft-deleted staff still hold a TFN; a rotation must not strand it.
      paranoid: false,
    });
    if (rows.length === 0) break;
    offset += rows.length;

    for (const row of rows) {
      const next = {};
      for (const col of columns) {
        const current = row[col];
        if (!current) continue;
        try {
          next[col] = reencryptField(current, row.workspace_id);
        } catch (err) {
          // Collect and continue: one unreadable row must not abort the run and
          // leave the rest of the estate on the old key.
          failures.push(`${label}.${col} id=${row.id}: ${err.code || err.message}`);
        }
      }
      if (Object.keys(next).length > 0) {
        await row.update(next, { hooks: false, silent: true });
        migrated += 1;
      } else {
        skipped += 1;
      }
    }
  }
}

/* eslint-disable no-console -- CLI maintenance script */
console.log(`re-encrypt: ${migrated} rows migrated, ${skipped} with nothing to migrate`);
if (failures.length > 0) {
  console.error(`re-encrypt: ${failures.length} FAILED — these rows are unreadable under both keys:`);
  for (const f of failures) console.error(`  ${f}`);
}
/* eslint-enable no-console */

await sequelize.close();

// Non-zero exit so a deploy pipeline notices a partial migration.
if (failures.length > 0) process.exit(1);

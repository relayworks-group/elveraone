// Backfill the accrual invoice-sale journal (DR Accounts Receivable / CR Sales
// + GST) for every issued invoice. Fixes negative Accounts Receivable on
// invoices that were paid before postInvoiceSale existed. Idempotent — invoices
// that already have the 'invoice' journal are skipped (replayed).
//
// Run (env selects the DB):
//   cd apps/api && NODE_ENV=staging node scripts/backfill-invoice-sale-postings.mjs
import { db } from '../src/db/models/index.js';
import { sequelize } from '../src/db/connection.js';
import { postInvoiceSale } from '../src/modules/accounting/invoice-payment-posting.js';

const { Invoice } = db;

// Issued = anything that's left draft and isn't voided.
const invoices = await Invoice.findAll({
  where: { status: ['approved', 'sent', 'partial', 'paid', 'overdue'] },
  raw: true,
});

let posted = 0;
let replayed = 0;
for (const inv of invoices) {
  const res = await sequelize.transaction((t) => postInvoiceSale(inv, { transaction: t }));
  if (res?.replayed) replayed += 1;
  else if (!res?.skipped) posted += 1;
}
// eslint-disable-next-line no-console -- CLI maintenance script
console.log(
  `invoice-sale backfill: ${posted} posted, ${replayed} already present, ${invoices.length} scanned`,
);
await sequelize.close();

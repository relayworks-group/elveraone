import { Router } from 'express';
import { ImportedTransactionQuerySchema, ImportedTransactionBulkIgnoreSchema } from '@elvera/shared';
import { validate } from '../../middleware/validate.js';
import { importedTransactionController } from './imported-transaction.controller.js';

const importedTransactionRoutes = Router();

// Feed data is read-only over HTTP — rows are only ever created by the sync
// worker. Ignoring/restoring posts nothing, so those are member-tier.

importedTransactionRoutes.get(
  '/',
  validate({ query: ImportedTransactionQuerySchema }),
  importedTransactionController.list,
);
// Declared before '/:id' so the literal path is not swallowed by the param.
importedTransactionRoutes.post(
  '/bulk-ignore',
  validate({ body: ImportedTransactionBulkIgnoreSchema }),
  importedTransactionController.bulkIgnore,
);
importedTransactionRoutes.get('/:id', importedTransactionController.getById);
importedTransactionRoutes.patch('/:id/ignore', importedTransactionController.ignore);
importedTransactionRoutes.patch('/:id/unignore', importedTransactionController.unignore);

export { importedTransactionRoutes };

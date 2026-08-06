import { Router } from 'express';
import { ReconciliationMatchSchema, ReconciliationUnmatchSchema } from '@elvera/shared';
import { validate } from '../../middleware/validate.js';
import { reconciliationController } from './reconciliation.controller.js';

const reconciliationRoutes = Router();

// Matching posts a journal, so it carries the same authority as recording an
// expense — member-tier. See middleware/permissions.js.

reconciliationRoutes.post(
  '/match',
  validate({ body: ReconciliationMatchSchema }),
  reconciliationController.match,
);
reconciliationRoutes.post(
  '/unmatch',
  validate({ body: ReconciliationUnmatchSchema }),
  reconciliationController.unmatch,
);

export { reconciliationRoutes };

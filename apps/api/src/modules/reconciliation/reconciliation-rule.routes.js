import { Router } from 'express';
import {
  ReconciliationRuleCreateSchema,
  ReconciliationRuleUpdateSchema,
  ReconciliationRuleQuerySchema,
} from '@elvera/shared';
import { validate } from '../../middleware/validate.js';
import { reconciliationRuleController } from './reconciliation.controller.js';

const reconciliationRuleRoutes = Router();

reconciliationRuleRoutes.get(
  '/',
  validate({ query: ReconciliationRuleQuerySchema }),
  reconciliationRuleController.list,
);
reconciliationRuleRoutes.post(
  '/',
  validate({ body: ReconciliationRuleCreateSchema }),
  reconciliationRuleController.create,
);
// Declared before '/:id' — otherwise the param route swallows the literal path.
reconciliationRuleRoutes.post('/apply', reconciliationRuleController.apply);
reconciliationRuleRoutes.get('/:id', reconciliationRuleController.getById);
reconciliationRuleRoutes.patch(
  '/:id',
  validate({ body: ReconciliationRuleUpdateSchema }),
  reconciliationRuleController.update,
);
reconciliationRuleRoutes.delete('/:id', reconciliationRuleController.remove);

export { reconciliationRuleRoutes };

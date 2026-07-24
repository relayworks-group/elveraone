import { Router } from 'express';
import { AccountCreateSchema, AccountUpdateSchema, AccountQuerySchema } from '@elvera/shared';
import { validate } from '../../middleware/validate.js';
import { accountController } from './account.controller.js';

const accountRoutes = Router();

// Auth + workspace context + RBAC handled globally by authorize
// middleware. See middleware/permissions.js for the role matrix —
// accounts are viewer/admin (the chart is owner-level configuration,
// not day-to-day data entry, so we skip the member tier).

accountRoutes.get('/', validate({ query: AccountQuerySchema }), accountController.list);
accountRoutes.post('/', validate({ body: AccountCreateSchema }), accountController.create);
accountRoutes.get('/:id', accountController.getById);
accountRoutes.patch('/:id', validate({ body: AccountUpdateSchema }), accountController.update);
accountRoutes.delete('/:id', accountController.remove);

export { accountRoutes };

import { Router } from 'express';
import { BankAccountCreateSchema, BankAccountUpdateSchema, BankAccountQuerySchema } from '@elvera/shared';
import { validate } from '../../middleware/validate.js';
import { bankAccountController } from './bank-account.controller.js';

const bankAccountRoutes = Router();

// Auth + workspace context + RBAC handled globally by the authorize middleware
// (see middleware/permissions.js). Bank accounts are viewer/admin: pointing a
// feed at a GL account is configuration, not day-to-day data entry.

bankAccountRoutes.get('/', validate({ query: BankAccountQuerySchema }), bankAccountController.list);
bankAccountRoutes.post('/', validate({ body: BankAccountCreateSchema }), bankAccountController.create);
bankAccountRoutes.get('/:id', bankAccountController.getById);
bankAccountRoutes.patch('/:id', validate({ body: BankAccountUpdateSchema }), bankAccountController.update);
bankAccountRoutes.delete('/:id', bankAccountController.remove);

export { bankAccountRoutes };

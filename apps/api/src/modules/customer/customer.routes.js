import { Router } from 'express';
import {
  CustomerCreateSchema,
  CustomerUpdateSchema,
  CustomerQuerySchema,
  CustomerInteractionCreateSchema,
  CustomerInteractionQuerySchema,
} from '@elvera/shared';
import { validate } from '../../middleware/validate.js';
import { customerController } from './customer.controller.js';
import { customerInteractionController } from './customer-interaction.controller.js';

const customerRoutes = Router();

// Auth + workspace context + RBAC handled globally by authorize middleware
// (see middleware/permissions.js for the role matrix — customers: viewer/
// member/admin).

customerRoutes.get('/', validate({ query: CustomerQuerySchema }), customerController.list);
customerRoutes.post('/', validate({ body: CustomerCreateSchema }), customerController.create);
customerRoutes.get('/:id', customerController.getById);
customerRoutes.patch('/:id', validate({ body: CustomerUpdateSchema }), customerController.update);
customerRoutes.delete('/:id', customerController.remove);

// Interactions (note / email / sms / call) — nested under the
// customer so the parent id is available as `req.params.id`. Listed
// here rather than in a sub-router so the route table stays in one
// place; both endpoints share `:id` semantics with the CRUD above.
customerRoutes.get(
  '/:id/interactions',
  validate({ query: CustomerInteractionQuerySchema }),
  customerInteractionController.list,
);
customerRoutes.post(
  '/:id/interactions',
  validate({ body: CustomerInteractionCreateSchema }),
  customerInteractionController.create,
);

export { customerRoutes };

import { Router } from 'express';
import {
  CustomerCreateSchema,
  CustomerUpdateSchema,
  CustomerQuerySchema,
  InteractionCreateSchema,
  InteractionQuerySchema,
} from '@elvera/shared';
import { validate } from '../../middleware/validate.js';
import { customerController } from './customer.controller.js';
import { interactionController } from './interaction.controller.js';

const customerRoutes = Router();

// Auth + workspace context + RBAC handled globally by authorize middleware.

customerRoutes.get('/', validate({ query: CustomerQuerySchema }), customerController.list);
customerRoutes.post('/', validate({ body: CustomerCreateSchema }), customerController.create);
customerRoutes.get('/:id', customerController.getById);
customerRoutes.patch('/:id', validate({ body: CustomerUpdateSchema }), customerController.update);
customerRoutes.delete('/:id', customerController.remove);

// Nested interactions (activity log) for a customer.
customerRoutes.get(
  '/:id/interactions',
  validate({ query: InteractionQuerySchema }),
  interactionController.list,
);
customerRoutes.post(
  '/:id/interactions',
  validate({ body: InteractionCreateSchema }),
  interactionController.create,
);

export { customerRoutes };

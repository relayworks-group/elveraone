import { Router } from 'express';
import {
  DiscountCodeCreateSchema,
  DiscountCodeUpdateSchema,
  DiscountCodeQuerySchema,
} from '@elvera/shared';
import { validate } from '../../middleware/validate.js';
import { discountCodeController } from './discount-code.controller.js';

const discountCodeRoutes = Router();

// Auth + workspace context + RBAC handled globally by authorize middleware.

discountCodeRoutes.get(
  '/',
  validate({ query: DiscountCodeQuerySchema }),
  discountCodeController.list,
);
discountCodeRoutes.post(
  '/',
  validate({ body: DiscountCodeCreateSchema }),
  discountCodeController.create,
);
discountCodeRoutes.get('/:id', discountCodeController.getById);
discountCodeRoutes.patch(
  '/:id',
  validate({ body: DiscountCodeUpdateSchema }),
  discountCodeController.update,
);
discountCodeRoutes.delete('/:id', discountCodeController.remove);

export { discountCodeRoutes };

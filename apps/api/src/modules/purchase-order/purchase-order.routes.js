import { Router } from 'express';
import {
  PurchaseOrderCreateSchema,
  PurchaseOrderUpdateSchema,
  PurchaseOrderQuerySchema,
  ReceivePurchaseOrderSchema,
} from '@elvera/shared';
import { validate } from '../../middleware/validate.js';
import { idempotency } from '../../middleware/idempotency.js';
import { purchaseOrderController } from './purchase-order.controller.js';

const purchaseOrderRoutes = Router();

// Auth + workspace context + RBAC handled globally by authorize middleware.

purchaseOrderRoutes.get(
  '/',
  validate({ query: PurchaseOrderQuerySchema }),
  purchaseOrderController.list,
);
purchaseOrderRoutes.post(
  '/',
  validate({ body: PurchaseOrderCreateSchema }),
  purchaseOrderController.create,
);
purchaseOrderRoutes.get('/:id', purchaseOrderController.getById);
purchaseOrderRoutes.patch(
  '/:id',
  validate({ body: PurchaseOrderUpdateSchema }),
  purchaseOrderController.update,
);
// Receiving is idempotent per receipt (Idempotency-Key optional but honoured).
purchaseOrderRoutes.post(
  '/:id/receive',
  validate({ body: ReceivePurchaseOrderSchema }),
  idempotency(),
  purchaseOrderController.receive,
);

export { purchaseOrderRoutes };

import { Router } from 'express';
import {
  PurchaseOrderCreateSchema,
  PurchaseOrderUpdateSchema,
  PurchaseOrderQuerySchema,
  PurchaseOrderReceiveSchema,
} from '@elvera/shared';
import { validate } from '../../middleware/validate.js';
import { purchaseOrderController } from './purchase-order.controller.js';

const purchaseOrderRoutes = Router();

// Auth + workspace context + RBAC handled globally by authorize middleware
// (see permissions.js for the role matrix).
purchaseOrderRoutes.get('/', validate({ query: PurchaseOrderQuerySchema }), purchaseOrderController.list);
purchaseOrderRoutes.post('/', validate({ body: PurchaseOrderCreateSchema }), purchaseOrderController.create);
purchaseOrderRoutes.get('/:id', purchaseOrderController.getById);
purchaseOrderRoutes.patch(
  '/:id',
  validate({ body: PurchaseOrderUpdateSchema }),
  purchaseOrderController.update,
);
purchaseOrderRoutes.delete('/:id', purchaseOrderController.remove);
purchaseOrderRoutes.post(
  '/:id/receive',
  validate({ body: PurchaseOrderReceiveSchema }),
  purchaseOrderController.receive,
);

export { purchaseOrderRoutes };

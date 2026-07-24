import { Router } from 'express';
import { OrderQuerySchema, OrderUpdateSchema } from '@elvera/shared';
import { validate } from '../../middleware/validate.js';
import { orderController } from './order.controller.js';

const orderRoutes = Router();

// Auth + workspace context + RBAC handled globally by authorize middleware.

orderRoutes.get('/', validate({ query: OrderQuerySchema }), orderController.list);
orderRoutes.get('/:id', orderController.getById);
orderRoutes.patch('/:id', validate({ body: OrderUpdateSchema }), orderController.update);

export { orderRoutes };

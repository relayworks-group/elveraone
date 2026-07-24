import { Router } from 'express';
import { orderController } from './order.controller.js';

const orderRoutes = Router();

// Admin reads only for v1 — orders are created via the public
// checkout-session flow and finalised by the Stripe webhook. There's
// no direct POST or PATCH on this surface.

orderRoutes.get('/', orderController.list);
orderRoutes.get('/:id', orderController.getById);

export { orderRoutes };

import { Router } from 'express';
import { PosSaleCreateSchema, PosSaleQuerySchema } from '@elvera/shared';
import { validate } from '../../middleware/validate.js';
import { requireIdempotency } from '../../middleware/idempotency.js';
import { posController } from './pos.controller.js';

const posRoutes = Router();

// Auth + workspace context + RBAC handled globally by authorize middleware
// (see permissions.js). A sale takes money, so the Idempotency-Key header is
// required — a retried POST returns the original sale, never a double-charge.
posRoutes.post(
  '/sales',
  requireIdempotency('pos-sale'),
  validate({ body: PosSaleCreateSchema }),
  posController.createSale,
);
posRoutes.get('/sales', validate({ query: PosSaleQuerySchema }), posController.listSales);
posRoutes.get('/sales/:id', posController.getSale);

export { posRoutes };

import { Router } from 'express';
import { PosSaleSchema } from '@elvera/shared';
import { validate } from '../../middleware/validate.js';
import { idempotency } from '../../middleware/idempotency.js';
import { posController } from './pos.controller.js';

const posRoutes = Router();

// Auth + workspace context + RBAC handled globally by authorize middleware.
// Idempotency-Key is honoured so a retried till submission never double-charges.

posRoutes.post('/sales', validate({ body: PosSaleSchema }), idempotency(), posController.createSale);

export { posRoutes };

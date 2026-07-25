import { Router } from 'express';
import {
  PayrunCreateSchema,
  PayrunUpdateSchema,
  PayrunQuerySchema,
  PayrunProcessSchema,
  PayrunMarkPaidSchema,
  PayrunLodgeStpSchema,
} from '@elvera/shared';
import { validate } from '../../middleware/validate.js';
import { requireStaffEnabled } from './require-staff.js';
import { payrunController } from './payrun.controller.js';

const payrunRoutes = Router();

// Auth + workspace context + RBAC handled globally by authorize middleware
// (admin only — see permissions.js).
// The whole module is gated on BusinessSettings.has_staff (Jira 2.12).
payrunRoutes.use(requireStaffEnabled);
payrunRoutes.get('/', validate({ query: PayrunQuerySchema }), payrunController.list);
payrunRoutes.post('/', validate({ body: PayrunCreateSchema }), payrunController.create);
payrunRoutes.get('/:id', payrunController.getById);
payrunRoutes.patch('/:id', validate({ body: PayrunUpdateSchema }), payrunController.update);
payrunRoutes.post('/:id/process', validate({ body: PayrunProcessSchema }), payrunController.process);
payrunRoutes.post('/:id/mark-paid', validate({ body: PayrunMarkPaidSchema }), payrunController.markPaid);
payrunRoutes.post('/:id/lodge-stp', validate({ body: PayrunLodgeStpSchema }), payrunController.lodgeStp);

export { payrunRoutes };

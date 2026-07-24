import { Router } from 'express';
import {
  StaffCreateSchema,
  StaffUpdateSchema,
  StaffQuerySchema,
  PayrunCreateSchema,
  PayrunUpdateSchema,
  PayrunMarkPaidSchema,
  PayrunQuerySchema,
  SuperContributionCreateSchema,
  SuperContributionQuerySchema,
  SuperMarkPaidSchema,
} from '@elvera/shared';
import { validate } from '../../middleware/validate.js';
import { staffController } from './staff.controller.js';
import { payrunController } from './payrun.controller.js';
import { superContributionController } from './super-contribution.controller.js';

const payrollRoutes = Router();

// Auth + workspace context + RBAC handled globally by authorize middleware.

// ── Staff (Epic 9.1) ──
payrollRoutes.get('/staff', validate({ query: StaffQuerySchema }), staffController.list);
payrollRoutes.post('/staff', validate({ body: StaffCreateSchema }), staffController.create);
payrollRoutes.get('/staff/:id', staffController.getById);
payrollRoutes.patch('/staff/:id', validate({ body: StaffUpdateSchema }), staffController.update);
payrollRoutes.delete('/staff/:id', staffController.remove);

// ── Pay runs (Epic 9.2/9.3/9.4) ──
payrollRoutes.get('/payruns', validate({ query: PayrunQuerySchema }), payrunController.list);
payrollRoutes.post('/payruns', validate({ body: PayrunCreateSchema }), payrunController.create);
payrollRoutes.get('/payruns/:id', payrunController.getById);
payrollRoutes.patch('/payruns/:id', validate({ body: PayrunUpdateSchema }), payrunController.update);
payrollRoutes.post('/payruns/:id/process', payrunController.process);
payrollRoutes.post(
  '/payruns/:id/mark-paid',
  validate({ body: PayrunMarkPaidSchema }),
  payrunController.markPaid,
);
payrollRoutes.delete('/payruns/:id', payrunController.remove);

// ── Super contributions (Epic 9.5) ──
payrollRoutes.get(
  '/super-contributions',
  validate({ query: SuperContributionQuerySchema }),
  superContributionController.list,
);
payrollRoutes.post(
  '/super-contributions',
  validate({ body: SuperContributionCreateSchema }),
  superContributionController.create,
);
payrollRoutes.post(
  '/super-contributions/:id/mark-paid',
  validate({ body: SuperMarkPaidSchema }),
  superContributionController.markPaid,
);

export { payrollRoutes };

import { Router } from 'express';
import {
  SuperContributionCreateSchema,
  SuperContributionQuerySchema,
  SuperContributionMarkPaidSchema,
} from '@elvera/shared';
import { validate } from '../../middleware/validate.js';
import { requireStaffEnabled } from './require-staff.js';
import { superContributionController } from './super-contribution.controller.js';

const superContributionRoutes = Router();

// Auth + workspace context + RBAC handled globally by authorize middleware
// (admin only — see permissions.js).
// The whole module is gated on BusinessSettings.has_staff (Jira 2.12).
superContributionRoutes.use(requireStaffEnabled);
superContributionRoutes.get(
  '/',
  validate({ query: SuperContributionQuerySchema }),
  superContributionController.list,
);
superContributionRoutes.post(
  '/',
  validate({ body: SuperContributionCreateSchema }),
  superContributionController.create,
);
superContributionRoutes.post(
  '/:id/mark-paid',
  validate({ body: SuperContributionMarkPaidSchema }),
  superContributionController.markPaid,
);

export { superContributionRoutes };

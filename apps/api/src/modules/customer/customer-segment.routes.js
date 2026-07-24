import { Router } from 'express';
import {
  CustomerSegmentCreateSchema,
  CustomerSegmentUpdateSchema,
  CustomerSegmentQuerySchema,
  SegmentCriteriaSchema,
  SegmentMembershipSchema,
} from '@elvera/shared';
import { validate } from '../../middleware/validate.js';
import { customerSegmentController } from './customer-segment.controller.js';

const customerSegmentRoutes = Router();

// Auth + workspace context + RBAC handled globally by authorize
// middleware (see permissions.js for the role matrix).
customerSegmentRoutes.get(
  '/',
  validate({ query: CustomerSegmentQuerySchema }),
  customerSegmentController.list,
);
customerSegmentRoutes.post(
  '/',
  validate({ body: CustomerSegmentCreateSchema }),
  customerSegmentController.create,
);
customerSegmentRoutes.get('/:id', customerSegmentController.getById);
customerSegmentRoutes.patch(
  '/:id',
  validate({ body: CustomerSegmentUpdateSchema }),
  customerSegmentController.update,
);
customerSegmentRoutes.delete('/:id', customerSegmentController.remove);

// Preview — raw criteria → count + sample. Used by the segment
// editor before saving. Not nested under a segment id because the
// criteria might not have been saved yet.
customerSegmentRoutes.post(
  '/preview',
  validate({ body: SegmentCriteriaSchema }),
  customerSegmentController.preview,
);

// Static membership — list / add / remove.
customerSegmentRoutes.get('/:id/members', customerSegmentController.listMembers);
customerSegmentRoutes.post(
  '/:id/members',
  validate({ body: SegmentMembershipSchema }),
  customerSegmentController.addMembers,
);
customerSegmentRoutes.delete(
  '/:id/members',
  validate({ body: SegmentMembershipSchema }),
  customerSegmentController.removeMembers,
);

export { customerSegmentRoutes };

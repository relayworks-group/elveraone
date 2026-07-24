import { Router } from 'express';
import {
  SegmentCreateSchema,
  SegmentUpdateSchema,
  SegmentQuerySchema,
  SegmentMembersSchema,
} from '@elvera/shared';
import { validate } from '../../middleware/validate.js';
import { segmentController } from './segment.controller.js';

const segmentRoutes = Router();

segmentRoutes.get('/', validate({ query: SegmentQuerySchema }), segmentController.list);
segmentRoutes.post('/', validate({ body: SegmentCreateSchema }), segmentController.create);
segmentRoutes.get('/:id', segmentController.getById);
segmentRoutes.patch('/:id', validate({ body: SegmentUpdateSchema }), segmentController.update);
segmentRoutes.delete('/:id', segmentController.remove);

// Live member count for the editor preview.
segmentRoutes.get('/:id/preview', segmentController.preview);

// Static-segment membership management.
segmentRoutes.get('/:id/members', segmentController.listMembers);
segmentRoutes.post('/:id/members', validate({ body: SegmentMembersSchema }), segmentController.addMembers);
segmentRoutes.delete(
  '/:id/members',
  validate({ body: SegmentMembersSchema }),
  segmentController.removeMembers,
);

export { segmentRoutes };

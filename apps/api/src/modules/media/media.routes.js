import { Router } from 'express';
import { MediaAssetCreateSchema, MediaAssetUpdateSchema, MediaAssetQuerySchema } from '@elvera/shared';
import { validate } from '../../middleware/validate.js';
import { mediaController } from './media.controller.js';

// Workspace media library. Binary uploads go straight to S3 via the
// presign route; these endpoints only manage the catalogue rows.
const mediaRoutes = Router();

mediaRoutes.get('/', validate({ query: MediaAssetQuerySchema }), mediaController.list);
mediaRoutes.post('/', validate({ body: MediaAssetCreateSchema }), mediaController.create);
mediaRoutes.patch('/:id', validate({ body: MediaAssetUpdateSchema }), mediaController.update);
mediaRoutes.delete('/:id', mediaController.remove);

export { mediaRoutes };

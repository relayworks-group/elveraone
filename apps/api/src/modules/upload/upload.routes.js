import { Router } from 'express';
import { PresignUploadSchema } from '@elvera/shared';
import { validate } from '../../middleware/validate.js';
import { uploadController } from './upload.controller.js';

const uploadRoutes = Router();

uploadRoutes.post('/presign', validate({ body: PresignUploadSchema }), uploadController.presign);

export { uploadRoutes };

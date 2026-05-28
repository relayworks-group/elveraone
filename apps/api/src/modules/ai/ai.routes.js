import { Router } from 'express';
import { ProductCopySchema } from '@elvera/shared';
import { validate } from '../../middleware/validate.js';
import { aiController } from './ai.controller.js';

const aiRoutes = Router();

aiRoutes.post('/product-copy', validate({ body: ProductCopySchema }), aiController.productCopy);

export { aiRoutes };

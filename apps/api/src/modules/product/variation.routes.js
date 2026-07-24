import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { VariationCreateSchema, VariationUpdateSchema } from '@elvera/shared';
import { variationController } from './variation.controller.js';

// mergeParams: true so `:id` (the parent product) is visible to handlers
// even though it was matched on the outer router.
const variationRoutes = Router({ mergeParams: true });

variationRoutes.get('/', variationController.list);
variationRoutes.post('/', validate({ body: VariationCreateSchema }), variationController.create);
variationRoutes.get('/:variationId', variationController.getById);
variationRoutes.patch('/:variationId', validate({ body: VariationUpdateSchema }), variationController.update);
variationRoutes.delete('/:variationId', variationController.remove);

export { variationRoutes };

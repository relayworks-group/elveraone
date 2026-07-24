import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { CategoryCreateSchema, CategoryUpdateSchema, CategoryQuerySchema } from '@elvera/shared';
import { categoryController } from './category.controller.js';

const categoryRoutes = Router();

categoryRoutes.get('/', validate({ query: CategoryQuerySchema }), categoryController.list);
categoryRoutes.post('/', validate({ body: CategoryCreateSchema }), categoryController.create);
categoryRoutes.patch('/:id', validate({ body: CategoryUpdateSchema }), categoryController.update);
categoryRoutes.delete('/:id', categoryController.remove);

export { categoryRoutes };

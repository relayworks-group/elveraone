import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { ProductCreateSchema, ProductUpdateSchema, ProductQuerySchema } from '@elvera/shared';
import { productController } from './product.controller.js';
import { variationRoutes } from './variation.routes.js';

const productRoutes = Router();

// Auth + workspace context + RBAC handled globally by authorize middleware
// (see middleware/permissions.js for the role matrix).

productRoutes.get('/', validate({ query: ProductQuerySchema }), productController.list);
productRoutes.post('/', validate({ body: ProductCreateSchema }), productController.create);
productRoutes.get('/:id', productController.getById);
productRoutes.patch('/:id', validate({ body: ProductUpdateSchema }), productController.update);
productRoutes.delete('/:id', productController.remove);

// Nested variation routes — /v1/products/:id/variations[/:variationId]
productRoutes.use('/:id/variations', variationRoutes);

export { productRoutes };

import { Router } from 'express';
import { InventoryQuerySchema } from '@elvera/shared';
import { validate } from '../../middleware/validate.js';
import { inventoryController } from './inventory.controller.js';

const inventoryRoutes = Router();

inventoryRoutes.get('/', validate({ query: InventoryQuerySchema }), inventoryController.list);

export { inventoryRoutes };

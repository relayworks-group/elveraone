import { Router } from 'express';
import { StaffCreateSchema, StaffUpdateSchema, StaffQuerySchema } from '@elvera/shared';
import { validate } from '../../middleware/validate.js';
import { staffController } from './staff.controller.js';

const staffRoutes = Router();

// Auth + workspace context + RBAC handled globally by authorize middleware.
// Payroll data is sensitive — every route requires admin (see permissions.js).
staffRoutes.get('/', validate({ query: StaffQuerySchema }), staffController.list);
staffRoutes.post('/', validate({ body: StaffCreateSchema }), staffController.create);
staffRoutes.get('/:id', staffController.getById);
staffRoutes.patch('/:id', validate({ body: StaffUpdateSchema }), staffController.update);
staffRoutes.delete('/:id', staffController.remove);

export { staffRoutes };

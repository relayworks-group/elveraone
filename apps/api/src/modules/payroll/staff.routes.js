import { Router } from 'express';
import { StaffCreateSchema, StaffUpdateSchema, StaffQuerySchema } from '@elvera/shared';
import { validate } from '../../middleware/validate.js';
import { requireStaffEnabled } from './require-staff.js';
import { staffController } from './staff.controller.js';

const staffRoutes = Router();

// Auth + workspace context + RBAC handled globally by authorize middleware.
// Payroll data is sensitive — every route requires admin (see permissions.js).
// The whole module is gated on BusinessSettings.has_staff (Jira 2.12).
staffRoutes.use(requireStaffEnabled);
staffRoutes.get('/', validate({ query: StaffQuerySchema }), staffController.list);
staffRoutes.post('/', validate({ body: StaffCreateSchema }), staffController.create);
staffRoutes.get('/:id', staffController.getById);
staffRoutes.patch('/:id', validate({ body: StaffUpdateSchema }), staffController.update);
staffRoutes.delete('/:id', staffController.remove);

export { staffRoutes };

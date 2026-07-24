import { Router } from 'express';
import { ExpenseCreateSchema, ExpenseUpdateSchema, ExpenseQuerySchema } from '@elvera/shared';
import { validate } from '../../middleware/validate.js';
import { expenseController } from './expense.controller.js';

const expenseRoutes = Router();

// Auth + workspace context + RBAC handled globally by authorize middleware
// (see permissions.js for the role matrix).
expenseRoutes.get('/', validate({ query: ExpenseQuerySchema }), expenseController.list);
expenseRoutes.post('/', validate({ body: ExpenseCreateSchema }), expenseController.create);
expenseRoutes.get('/:id', expenseController.getById);
expenseRoutes.patch('/:id', validate({ body: ExpenseUpdateSchema }), expenseController.update);
expenseRoutes.delete('/:id', expenseController.remove);

export { expenseRoutes };

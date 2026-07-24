import { Router } from 'express';
import { InvoiceQuerySchema } from '@elvera/shared';
import { validate } from '../../middleware/validate.js';
import { invoiceController } from './invoice.controller.js';

const invoiceRoutes = Router();

// Auth + workspace context + RBAC handled globally by authorize middleware.
// Full invoice CRUD/send lands with EPIC 5; POS creates invoices server-side,
// so this exposes read access for now.

invoiceRoutes.get('/', validate({ query: InvoiceQuerySchema }), invoiceController.list);
invoiceRoutes.get('/:id', invoiceController.getById);

export { invoiceRoutes };

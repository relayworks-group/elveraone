import { Router } from 'express';
import {
  InvoiceCreateSchema,
  InvoiceUpdateSchema,
  InvoiceQuerySchema,
  InvoiceSendSchema,
  InvoiceMarkPaidSchema,
} from '@elvera/shared';
import { validate } from '../../middleware/validate.js';
import { invoiceController } from './invoice.controller.js';

const invoiceRoutes = Router();

invoiceRoutes.get('/', validate({ query: InvoiceQuerySchema }), invoiceController.list);
invoiceRoutes.post('/', validate({ body: InvoiceCreateSchema }), invoiceController.create);
invoiceRoutes.get('/:id', invoiceController.getById);
invoiceRoutes.patch('/:id', validate({ body: InvoiceUpdateSchema }), invoiceController.update);
invoiceRoutes.delete('/:id', invoiceController.remove);
invoiceRoutes.post('/:id/approve', invoiceController.approve);
invoiceRoutes.post('/:id/send', validate({ body: InvoiceSendSchema }), invoiceController.send);
invoiceRoutes.post('/:id/mark-paid', validate({ body: InvoiceMarkPaidSchema }), invoiceController.markPaid);
invoiceRoutes.get('/:id/pdf', invoiceController.pdf);

export { invoiceRoutes };

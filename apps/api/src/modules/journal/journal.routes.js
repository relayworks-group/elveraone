import { Router } from 'express';
import { ManualJournalCreateSchema, JournalQuerySchema } from '@elvera/shared';
import { validate } from '../../middleware/validate.js';
import { journalController } from './journal.controller.js';

const journalRoutes = Router();

// Auth + workspace context + RBAC handled globally by authorize middleware.

journalRoutes.get('/', validate({ query: JournalQuerySchema }), journalController.list);
journalRoutes.post('/', validate({ body: ManualJournalCreateSchema }), journalController.create);
journalRoutes.get('/:id', journalController.getById);

export { journalRoutes };

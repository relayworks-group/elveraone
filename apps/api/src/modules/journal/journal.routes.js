import { Router } from 'express';
import { ManualJournalCreateSchema, ManualJournalQuerySchema } from '@elvera/shared';
import { validate } from '../../middleware/validate.js';
import { journalController } from './journal.controller.js';

const journalRoutes = Router();

// Auth + workspace context + RBAC handled globally by authorize
// middleware. See middleware/permissions.js — journals: viewer for
// reads, member to post a manual journal (bookkeepers, not just
// admins, need to be able to post adjusting entries).

journalRoutes.get('/', validate({ query: ManualJournalQuerySchema }), journalController.list);
journalRoutes.post('/', validate({ body: ManualJournalCreateSchema }), journalController.create);
journalRoutes.get('/:id', journalController.getById);

export { journalRoutes };

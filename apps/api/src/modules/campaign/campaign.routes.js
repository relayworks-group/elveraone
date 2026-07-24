import { Router } from 'express';
import {
  CampaignCreateSchema,
  CampaignUpdateSchema,
  CampaignQuerySchema,
  CampaignSendSchema,
  CampaignSendsQuerySchema,
} from '@elvera/shared';
import { validate } from '../../middleware/validate.js';
import { campaignController } from './campaign.controller.js';

const campaignRoutes = Router();

campaignRoutes.get('/', validate({ query: CampaignQuerySchema }), campaignController.list);
campaignRoutes.post('/', validate({ body: CampaignCreateSchema }), campaignController.create);
campaignRoutes.get('/:id', campaignController.getById);
campaignRoutes.patch('/:id', validate({ body: CampaignUpdateSchema }), campaignController.update);
campaignRoutes.delete('/:id', campaignController.remove);

// Fan-out send (or a single test send when body carries test_to).
campaignRoutes.post('/:id/send', validate({ body: CampaignSendSchema }), campaignController.send);
// Per-recipient send results.
campaignRoutes.get('/:id/sends', validate({ query: CampaignSendsQuerySchema }), campaignController.listSends);

export { campaignRoutes };

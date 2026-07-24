import { Router } from 'express';
import { CampaignCreateSchema, CampaignUpdateSchema, CampaignQuerySchema } from '@elvera/shared';
import { validate } from '../../middleware/validate.js';
import { campaignController } from './campaign.controller.js';

const campaignRoutes = Router();

// Auth + workspace context + RBAC handled globally by authorize middleware.

campaignRoutes.get('/', validate({ query: CampaignQuerySchema }), campaignController.list);
campaignRoutes.post('/', validate({ body: CampaignCreateSchema }), campaignController.create);
campaignRoutes.get('/:id', campaignController.getById);
campaignRoutes.patch('/:id', validate({ body: CampaignUpdateSchema }), campaignController.update);
campaignRoutes.delete('/:id', campaignController.remove);
campaignRoutes.post('/:id/send', campaignController.send);

export { campaignRoutes };

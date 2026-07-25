import { Router } from 'express';
import { SmsSendSchema } from '@elvera/shared';
import { validate } from '../../middleware/validate.js';
import { smsController } from './sms.controller.js';

const smsRoutes = Router();

// Auth + workspace context + RBAC handled globally by authorize middleware
// (member — see permissions.js). One-off sends, distinct from campaign
// fan-out which lives under /campaigns.

smsRoutes.post('/send', validate({ body: SmsSendSchema }), smsController.send);

export { smsRoutes };

import { Router } from 'express';
import { UpdateStoreSettingsSchema } from '@elvera/shared';
import { validate } from '../../middleware/validate.js';
import { storeSettingsController } from './store-settings.controller.js';

const storefrontRoutes = Router();

// Auth + workspace context + RBAC handled globally by authorize middleware.
// Singleton resource per workspace — the GET handler auto-creates a row
// with defaults if none exists yet.

storefrontRoutes.get('/settings', storeSettingsController.get);
storefrontRoutes.patch(
  '/settings',
  validate({ body: UpdateStoreSettingsSchema }),
  storeSettingsController.update,
);

export { storefrontRoutes };

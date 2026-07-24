import { Router } from 'express';
import { connectController } from './connect.controller.js';

// Merchant-facing Stripe Connect onboarding for storefront payments
// (ADR 0001). Workspace context + admin role are enforced by the auth /
// permission middleware (see middleware/permissions.js). Mounted at
// /v1/payments/connect.
const connectRoutes = Router();

connectRoutes.get('/connect/status', connectController.status);
connectRoutes.post('/connect/onboard', connectController.onboard);

export { connectRoutes };

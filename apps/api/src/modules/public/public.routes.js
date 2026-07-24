import { Router } from 'express';
import { publicController } from './public.controller.js';

const publicRoutes = Router();

// All routes here are unauthenticated — the permission table marks each
// one `public: true` so the authorize middleware lets them through. Tenant
// is resolved server-side from the URL slug, Host header (custom_domain),
// or X-Storefront-Slug header — never from the request body.

publicRoutes.get('/stores/:slug', publicController.getStore);
publicRoutes.get('/pages/:type', publicController.getPage);
publicRoutes.get('/products', publicController.listProducts);
publicRoutes.get('/products/:slug', publicController.getProduct);
publicRoutes.get('/categories', publicController.listCategories);

// CRM marketing (EPIC 7): unsubscribe + Twilio inbound STOP webhook.
publicRoutes.get('/unsubscribe', publicController.unsubscribe);
publicRoutes.post('/sms/inbound', publicController.smsInbound);

export { publicRoutes };

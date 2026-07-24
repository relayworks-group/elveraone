import { Router } from 'express';
import { ProductCopySchema, AiStorefrontEditSchema } from '@elvera/shared';
import { validate } from '../../middleware/validate.js';
import { aiRateLimiter } from '../../middleware/rate-limit.js';
import { aiController } from './ai.controller.js';

const aiRoutes = Router();

// Every LLM-backed route is rate-limited (CLAUDE.md §8) and metered against the
// workspace's daily token budget in the service layer.
aiRoutes.get('/usage', aiController.usage);
aiRoutes.post(
  '/product-copy',
  aiRateLimiter,
  validate({ body: ProductCopySchema }),
  aiController.productCopy,
);
aiRoutes.post(
  '/storefront-edit',
  aiRateLimiter,
  validate({ body: AiStorefrontEditSchema }),
  aiController.storefrontEdit,
);

export { aiRoutes };

import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { authRateLimiter } from '../../middleware/rate-limit.js';
import { RegisterSchema, VerifyEmailSchema } from '@elvera/shared';
import { authController } from './auth.controller.js';
import { z } from 'zod';

const authRoutes = Router();

// Rate limit all auth endpoints
authRoutes.use(authRateLimiter);

// POST /v1/auth/register
authRoutes.post(
  '/register',
  validate({ body: RegisterSchema }),
  authController.register
);

// GET /v1/auth/verify-email?token=xxx
authRoutes.get(
  '/verify-email',
  validate({ query: VerifyEmailSchema }),
  authController.verifyEmail
);

// POST /v1/auth/resend-verification
authRoutes.post(
  '/resend-verification',
  validate({ body: z.object({ email: z.string().email() }) }),
  authController.resendVerification
);

export { authRoutes };

import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { authRateLimiter } from '../../middleware/rate-limit.js';
import { RegisterSchema, LoginSchema, VerifyEmailSchema } from '@elvera/shared';
import { authController } from './auth.controller.js';
import { z } from 'zod';

const authRoutes = Router();

// Rate limit all auth endpoints (10/min/IP)
authRoutes.use(authRateLimiter);

// POST /v1/auth/register
authRoutes.post(
  '/register',
  validate({ body: RegisterSchema }),
  authController.register
);

// POST /v1/auth/login
authRoutes.post(
  '/login',
  validate({ body: LoginSchema }),
  authController.login
);

// POST /v1/auth/refresh
authRoutes.post('/refresh', authController.refresh);

// POST /v1/auth/logout
authRoutes.post('/logout', authController.logout);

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

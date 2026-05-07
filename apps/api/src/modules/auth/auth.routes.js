import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { authenticate } from '../../middleware/authenticate.js';
import { authRateLimiter } from '../../middleware/rate-limit.js';
import { RegisterSchema, LoginSchema, VerifyEmailSchema, ForgotPasswordSchema, ResetPasswordSchema } from '@elvera/shared';
import { authController } from './auth.controller.js';
import { z } from 'zod';

const authRoutes = Router();

// Rate limit all auth endpoints (10/min/IP)
authRoutes.use(authRateLimiter);

// GET /v1/auth/me (authenticated)
authRoutes.get('/me', authenticate, authController.me);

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

// POST /v1/auth/forgot-password
authRoutes.post(
  '/forgot-password',
  validate({ body: ForgotPasswordSchema }),
  authController.forgotPassword
);

// POST /v1/auth/reset-password
authRoutes.post(
  '/reset-password',
  validate({ body: ResetPasswordSchema }),
  authController.resetPassword
);

export { authRoutes };

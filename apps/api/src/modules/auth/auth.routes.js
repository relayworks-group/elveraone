import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { authRateLimiter } from '../../middleware/rate-limit.js';
import { RegisterSchema, LoginSchema, VerifyEmailSchema, ForgotPasswordSchema, ResetPasswordSchema, UpdateProfileSchema, ChangePasswordSchema, NotificationPreferencesSchema } from '@elvera/shared';
import { authController } from './auth.controller.js';
import { z } from 'zod';

const authRoutes = Router();

// Rate limit all auth endpoints (10/min/IP)
authRoutes.use(authRateLimiter);

// Auth handled globally by authorize middleware (permissions.js)
authRoutes.get('/me', authController.me);
authRoutes.patch('/me', validate({ body: UpdateProfileSchema }), authController.updateMe);
authRoutes.post('/change-password', validate({ body: ChangePasswordSchema }), authController.changePassword);

// Sessions — list + revoke (current device cannot be revoked via this endpoint)
authRoutes.get('/sessions', authController.listSessions);
authRoutes.delete('/sessions/:sessionId', authController.revokeSession);

// Notification preferences
authRoutes.get('/notification-preferences', authController.getNotificationPreferences);
authRoutes.put('/notification-preferences', validate({ body: NotificationPreferencesSchema }), authController.putNotificationPreferences);
authRoutes.post('/register', validate({ body: RegisterSchema }), authController.register);
authRoutes.post('/login', validate({ body: LoginSchema }), authController.login);
authRoutes.post('/refresh', authController.refresh);
authRoutes.post('/logout', authController.logout);
authRoutes.get('/verify-email', validate({ query: VerifyEmailSchema }), authController.verifyEmail);
authRoutes.post('/resend-verification', validate({ body: z.object({ email: z.string().email() }) }), authController.resendVerification);
authRoutes.post('/forgot-password', validate({ body: ForgotPasswordSchema }), authController.forgotPassword);
authRoutes.post('/reset-password', validate({ body: ResetPasswordSchema }), authController.resetPassword);

// MFA routes
authRoutes.post('/mfa/login', authController.mfaLogin);
authRoutes.post('/mfa/setup', authController.mfaSetup);
authRoutes.post('/mfa/verify', authController.mfaVerify);
authRoutes.post('/mfa/disable', authController.mfaDisable);

export { authRoutes };

import { z } from 'zod';

export const RegisterSchema = z.object({
  email: z
    .string()
    .email('Invalid email address')
    .max(255)
    .transform((v) => v.toLowerCase().trim()),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  name: z.string().min(1, 'Name is required').max(255).trim(),
});

export const LoginSchema = z.object({
  email: z
    .string()
    .email()
    .max(255)
    .transform((v) => v.toLowerCase().trim()),
  password: z.string().min(1),
  remember: z.boolean().optional().default(false),
});

export const VerifyEmailSchema = z.object({
  token: z.string().min(1, 'Verification token is required'),
});

export const ForgotPasswordSchema = z.object({
  email: z
    .string()
    .email()
    .max(255)
    .transform((v) => v.toLowerCase().trim()),
});

export const ResetPasswordSchema = z.object({
  token: z.string().min(1, 'Reset token is required'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

export const UpdateProfileSchema = z
  .object({
    name: z.string().min(1, 'Name is required').max(255).trim().optional(),
    avatar_url: z.string().url('Must be a valid URL').max(500).nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { message: 'At least one field is required' });

export const ChangePasswordSchema = z.object({
  current_password: z.string().min(1, 'Current password is required'),
  new_password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

/**
 * Notification preferences are an open-ended map of `event_id -> channel flags`.
 * We keep this loose so new event types can be added without a schema change.
 */
export const NotificationPreferencesSchema = z.object({
  preferences: z.record(
    z.string(),
    z.object({
      in_app: z.boolean().optional(),
      email: z.boolean().optional(),
      push: z.boolean().optional(),
    }),
  ),
});

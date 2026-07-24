import { z } from 'zod';

// Storefront shopper account schemas. Separate from the staff auth schemas
// (auth.js) — customers are tenant-scoped and have no workspace/role/MFA.

const email = z
  .string()
  .email('Enter a valid email address')
  .max(255)
  .transform((v) => v.toLowerCase().trim());

export const CustomerRegisterSchema = z.object({
  email,
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  name: z.string().min(1, 'Name is required').max(255).trim(),
});

export const CustomerLoginSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password'),
});

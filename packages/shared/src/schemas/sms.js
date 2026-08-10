import { z } from 'zod';

const Ulid = z.string().trim().length(26);

// A dialable number: digits with optional +, spaces, dashes, parens. The
// server normalises to digits/+ before handing it to the SMS provider.
const DialablePhone = z
  .string()
  .trim()
  .min(6, 'Enter a valid phone number')
  .max(24)
  .regex(/^\+?[0-9 ()-]+$/, 'Phone may contain digits, spaces, dashes, parens and a leading +');

/**
 * One-off SMS to a single recipient (distinct from campaign fan-out).
 * Provide a customer_id (uses their stored phone unless `phone` overrides
 * it) or just a raw `phone` for an ad-hoc send.
 */
export const SmsSendSchema = z
  .object({
    customer_id: Ulid.optional(),
    phone: DialablePhone.optional(),
    body: z.string().trim().min(1, 'Message is required').max(1600),
  })
  .refine((v) => v.customer_id || v.phone, {
    message: 'Provide a customer_id or a phone number',
    path: ['phone'],
  });

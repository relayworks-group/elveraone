import { z } from 'zod';

// Shared primitives (kept local to the file, matching the repo convention).
const Bool = z
  .union([z.boolean(), z.enum(['true', 'false'])])
  .transform((v) => (typeof v === 'string' ? v === 'true' : v));

// Normalise to lowercase so imports and repeat orders reconcile to one row.
const EmailString = z.string().trim().toLowerCase().email('Enter a valid email address').max(255);
const TagString = z.string().trim().min(1).max(48);

// Permissive address block — every field optional; stored as JSON.
const AddressSchema = z
  .object({
    line1: z.string().trim().max(255).optional().nullable(),
    line2: z.string().trim().max(255).optional().nullable(),
    city: z.string().trim().max(120).optional().nullable(),
    state: z.string().trim().max(120).optional().nullable(),
    postcode: z.string().trim().max(20).optional().nullable(),
    country: z.string().trim().max(120).optional().nullable(),
  })
  .partial()
  .nullable()
  .optional();

// Base object — refinements are layered on top for create/update so we can
// `.partial()` the base directly (no `_def` unwrapping needed).
const customerObject = z.object({
  email: EmailString.nullable().optional(),
  name: z.string().trim().max(255).optional().nullable(),
  phone: z.string().trim().max(32).optional().nullable(),
  company: z.string().trim().max(255).optional().nullable(),
  billing_address: AddressSchema,
  shipping_address: AddressSchema,
  tags: z.array(TagString).max(50).nullable().optional(),
  notes: z.string().trim().max(5000).optional().nullable(),
});

// A customer needs at least a name or an email to be identifiable.
const hasIdentity = (d) => Boolean((d.name && d.name.trim()) || (d.email && d.email.trim()));
const identityIssue = { message: 'Provide at least a name or an email', path: ['name'] };

export const CustomerCreateSchema = customerObject.refine(hasIdentity, identityIssue);

// Update lets every field be optional; identity check only fires when the
// patch touches name/email (so patching only `notes` on an existing
// email-less customer isn't blocked).
export const CustomerUpdateSchema = customerObject
  .partial()
  .refine((d) => (d.name === undefined && d.email === undefined ? true : hasIdentity(d)), identityIssue);

export const CustomerQuerySchema = z.object({
  q: z.string().trim().min(1).max(120).optional(),
  segment_id: z.string().trim().max(26).optional(),
  tag: TagString.optional(),
  unsubscribed: Bool.optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().positive().max(200).optional().default(50),
});

export const InteractionTypeSchema = z.enum(['note', 'email', 'sms', 'call']);
export const InteractionTypeEnum = InteractionTypeSchema;

export const InteractionCreateSchema = z
  .object({
    type: InteractionTypeSchema.optional().default('note'),
    subject: z.string().trim().max(255).optional().nullable(),
    body: z.string().trim().max(10000).optional().nullable(),
    direction: z.enum(['in', 'out']).optional().nullable(),
    occurred_at: z.coerce.date().optional().nullable(),
  })
  .refine((d) => Boolean((d.subject && d.subject.trim()) || (d.body && d.body.trim())), {
    message: 'An interaction needs a subject or a body',
    path: ['body'],
  });

export const InteractionQuerySchema = z.object({
  type: InteractionTypeSchema.optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().positive().max(200).optional().default(50),
});

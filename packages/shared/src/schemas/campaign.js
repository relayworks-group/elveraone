import { z } from 'zod';

export const ChannelSchema = z.enum(['email', 'sms']);
export const ChannelEnum = ChannelSchema;

// Lifecycle states. Only 'draft' and 'scheduled' are user-settable via the
// API; the rest are driven by the send worker.
export const CampaignStatusSchema = z.enum([
  'draft',
  'scheduled',
  'sending',
  'sent',
  'failed',
  'cancelled',
]);
export const CampaignStatusEnum = CampaignStatusSchema;

const campaignObject = z.object({
  name: z.string().trim().min(1).max(255),
  channel: ChannelSchema,
  subject: z.string().trim().max(255).optional().nullable(),
  body: z.string().trim().min(1, 'Message body is required').max(50000),
  // Null audience = every subscribed customer in the workspace.
  segment_id: z.string().trim().max(26).optional().nullable(),
  scheduled_at: z.coerce.date().optional().nullable(),
});

// Email campaigns must carry a subject; SMS campaigns ignore it.
const emailNeedsSubject = (d) => {
  if (d.channel !== 'email') return true;
  return Boolean(d.subject && d.subject.trim());
};
const subjectIssue = { message: 'Email campaigns need a subject line', path: ['subject'] };

export const CampaignCreateSchema = campaignObject.refine(emailNeedsSubject, subjectIssue);

export const CampaignUpdateSchema = campaignObject
  .partial()
  // Only enforce the subject rule when the patch sets channel to email.
  .refine((d) => (d.channel === 'email' ? Boolean(d.subject && d.subject.trim()) : true), subjectIssue);

export const CampaignQuerySchema = z.object({
  q: z.string().trim().min(1).max(120).optional(),
  channel: ChannelSchema.optional(),
  status: CampaignStatusSchema.optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().positive().max(200).optional().default(50),
});

// Body for POST /campaigns/:id/send. `test_to` triggers a single test send
// to that address/number instead of the full audience.
export const CampaignSendSchema = z
  .object({
    test_to: z.string().trim().max(255).optional().nullable(),
  })
  .optional()
  .default({});

// Query for GET /campaigns/:id/sends (per-recipient results).
export const CampaignSendsQuerySchema = z.object({
  status: z.enum(['queued', 'sent', 'delivered', 'failed', 'skipped']).optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().positive().max(200).optional().default(50),
});

/**
 * Substitute {{token}} placeholders in a campaign body with customer fields.
 * Pure. Unknown tokens are left untouched so a stray brace never corrupts
 * the message. Supported: name, first_name, email, company.
 */
export function renderTemplate(body, customer) {
  if (typeof body !== 'string') return '';
  const c = customer || {};
  const name = (c.name || '').trim();
  const firstName = name ? name.split(/\s+/)[0] : '';
  const map = {
    name: name || 'there',
    first_name: firstName || 'there',
    email: c.email || '',
    company: c.company || '',
  };
  return body.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, key) => (key in map ? map[key] : match));
}

import { z } from 'zod';

// Marketing channel. The send worker routes through the email or SMS
// adapter based on this. Mirrors the design's `type` field.
export const CampaignChannelEnum = z.enum(['email', 'sms']);

// Lifecycle: draft → (scheduled) → sending → sent. `paused`/`failed` are
// terminal-ish states a campaign can be re-sent from. Automations (the
// recurring triggers below) will use `active`/`paused` once event hooks
// land; for now only `manual` campaigns are dispatched by the worker.
export const CampaignStatusEnum = z.enum(['draft', 'scheduled', 'sending', 'sent', 'paused', 'failed']);

// What kicks a campaign off. `manual` (one-off broadcast) and `all_customers`
// (broadcast to every consented customer, ignoring any segment) are wired to
// the send worker today; the recurring triggers are stored for the automations
// UI and a future event-driven dispatcher.
export const CampaignTriggerEnum = z.enum([
  'manual',
  'all_customers',
  'new_customer',
  'first_order',
  'order_confirmation',
  'post_purchase',
  'abandoned_cart',
  'inactive',
]);

// Per-send delivery state recorded in campaign_sends.
export const CampaignSendStatusEnum = z.enum(['pending', 'sent', 'failed']);

// Coerce empty-string form values to null so optional/nullable fields
// don't trip the validators when a form posts "".
const blankToNull = (schema) =>
  z.preprocess((v) => (v === '' || v === undefined ? null : v), schema.nullable());

const Name = z.string().trim().min(1, 'Name is required').max(255);
const Subject = z.string().trim().max(255);
const Body = z.string().trim().min(1, 'Message body is required').max(20000);
const Id = z.string().trim().length(26);

export const CampaignCreateSchema = z.object({
  name: Name,
  channel: CampaignChannelEnum,
  trigger: CampaignTriggerEnum.optional().default('manual'),
  segment_id: blankToNull(Id).optional(),
  subject: blankToNull(Subject).optional(),
  body: Body,
  scheduled_for: blankToNull(z.coerce.date()).optional(),
});

export const CampaignUpdateSchema = CampaignCreateSchema.partial();

export const CampaignQuerySchema = z.object({
  q: z.string().trim().min(1).max(255).optional(),
  channel: CampaignChannelEnum.optional(),
  status: CampaignStatusEnum.optional(),
  trigger: CampaignTriggerEnum.optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().positive().max(200).optional().default(50),
});

// BullMQ job payloads. `prepare` resolves the audience and fans out one
// `deliver` job per recipient. Validated on enqueue and on dequeue.
export const CampaignPrepareJobSchema = z.object({
  workspace_id: Id,
  campaign_id: Id,
});

export const CampaignDeliverJobSchema = z.object({
  workspace_id: Id,
  campaign_id: Id,
  send_id: Id,
});

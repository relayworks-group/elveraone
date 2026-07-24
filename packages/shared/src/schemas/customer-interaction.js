import { z } from 'zod';

export const InteractionTypeEnum = z.enum(['note', 'email', 'sms', 'call']);
export const InteractionDirectionEnum = z.enum(['inbound', 'outbound', 'internal']);

const ShortText = z.string().trim().max(255);
const IsoDateTime = z.string().trim().datetime({ offset: true });

// Channel-specific metadata. Free-form per channel — schema is loose
// on purpose because each integration (Mailgun message_id, Twilio call
// SID, etc.) carries different fields. Bounded to ~4KB so payloads
// don't blow up.
const ChannelMetadataSchema = z.record(z.unknown()).refine((v) => JSON.stringify(v).length <= 4096, {
  message: 'channel_metadata must be under 4KB serialized',
});

export const CustomerInteractionCreateSchema = z
  .object({
    type: InteractionTypeEnum,
    direction: InteractionDirectionEnum.optional(),
    subject: ShortText.optional(),
    body: z.string().trim().max(20_000).optional(),
    channel_metadata: ChannelMetadataSchema.optional().default({}),
    occurred_at: IsoDateTime.optional(),
  })
  .strict()
  .superRefine((val, ctx) => {
    // A note is just a body — direction is forced to 'internal'.
    // Other types need at least body OR subject so the timeline has
    // something to display.
    if (val.type !== 'note' && !val.body && !val.subject) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['body'],
        message: 'Either subject or body is required for email/sms/call',
      });
    }
  });

export const CustomerInteractionQuerySchema = z
  .object({
    type: InteractionTypeEnum.optional(),
    direction: InteractionDirectionEnum.optional(),
    cursor: z.string().trim().max(120).optional(),
    limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  })
  .strict();

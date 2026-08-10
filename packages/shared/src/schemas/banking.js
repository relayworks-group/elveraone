import { z } from 'zod';

const Id = z.string().trim().length(26);

export const ConnectionStatusEnum = z.enum(['pending', 'active', 'expired', 'revoked', 'error']);

export const BankSyncModeEnum = z.enum(['initial', 'incremental']);

// ─── Basiq (Jira 6.3 / 6.4) ───

// The consent redirect target. Constrained to an absolute http(s) URL so a
// caller cannot smuggle a javascript: scheme into a link the merchant clicks.
const RedirectUrl = z
  .string()
  .trim()
  .url()
  .max(2048)
  .refine((u) => /^https?:\/\//iu.test(u), 'redirect_url must be http(s)');

export const BasiqConnectInitSchema = z
  .object({
    // Optional — the server defaults the Basiq user's email to the workspace
    // owner's, so a client cannot bind the consent to an address it chose.
    mobile: z.string().trim().max(32).optional().nullable().or(z.literal('')),
    redirect_url: RedirectUrl.optional(),
  })
  .strict();

export const BasiqConnectFinaliseSchema = z
  .object({
    // Optional: the merchant may return in a different browser to the one that
    // started the flow, in which case the server resolves the pending row.
    connection_id: Id.optional(),
  })
  .strict();

// ─── Plaid (Jira 6.6, behind PLAID_ENABLED) ───

export const PlaidConnectInitSchema = z
  .object({
    country_codes: z.array(z.string().trim().length(2)).max(10).optional(),
    redirect_uri: RedirectUrl.optional(),
  })
  .strict();

export const PlaidConnectFinaliseSchema = z
  .object({
    public_token: z.string().trim().min(1).max(512),
    institution: z
      .object({
        id: z.string().trim().max(255).optional(),
        name: z.string().trim().max(255).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

// ─── Sync ───

// POST /banking/sync — kick a sync by hand. Omit both ids to sweep every active
// connection in the workspace.
export const BankSyncRequestSchema = z
  .object({
    connection_id: Id.optional(),
    bank_account_id: Id.optional(),
    mode: BankSyncModeEnum.optional().default('incremental'),
  })
  .strict();

// The BullMQ job payload. Validated on both enqueue and process so a malformed
// job cannot reach the provider client — same contract as CampaignDeliverJob.
export const BankSyncJobSchema = z
  .object({
    workspace_id: Id,
    provider: z.enum(['basiq', 'plaid']),
    connection_id: Id,
    mode: BankSyncModeEnum.default('incremental'),
  })
  .strict();

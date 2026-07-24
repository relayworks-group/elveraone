import { z } from 'zod';

export const CreateWorkspaceSchema = z.object({
  business_name: z.string().min(1, 'Business name is required').max(255).trim(),
  abn: z.string().max(20).optional().default(''),
  currency: z.enum(['AUD', 'USD', 'EUR', 'GBP', 'NZD']).default('AUD'),
  timezone: z.string().max(50).default('Australia/Sydney'),
  accounting_basis: z.enum(['accrual', 'cash']).default('accrual'),
  is_gst_registered: z.boolean().default(true),
  has_staff: z.boolean().default(false),
});

export const InviteMemberSchema = z.object({
  email: z
    .string()
    .email('Invalid email')
    .max(255)
    .transform((v) => v.toLowerCase().trim()),
  role: z.enum(['admin', 'member', 'viewer']).default('member'),
});

export const ChangeRoleSchema = z.object({
  role: z.enum(['admin', 'member', 'viewer']),
});

export const AcceptInviteSchema = z.object({
  token: z.string().min(1, 'Invite token is required'),
});

export const UpdateWorkspaceSchema = z
  .object({
    logo_url: z.string().url('Must be a valid URL').max(500).nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { message: 'At least one field is required' });

export const UpdateBusinessSettingsSchema = z
  .object({
    business_name: z.string().min(1).max(255).trim().optional(),
    abn: z.string().max(20).optional(),
    currency: z.enum(['AUD', 'USD', 'EUR', 'GBP', 'NZD']).optional(),
    timezone: z.string().max(50).optional(),
    accounting_basis: z.enum(['accrual', 'cash']).optional(),
    is_gst_registered: z.boolean().optional(),
    has_staff: z.boolean().optional(),
    financial_year_start_month: z.number().int().min(1).max(12).optional(),
    default_invoice_due_days: z.number().int().min(0).max(365).optional(),
    // Invoice branding / payment details (INV-106). Empty strings are
    // allowed (clears the field) and normalised to null at the service.
    business_address: z.string().max(512).optional().nullable().or(z.literal('')),
    business_phone: z.string().max(64).optional().nullable().or(z.literal('')),
    business_email: z.string().max(255).optional().nullable().or(z.literal('')),
    bank_account_name: z.string().max(255).optional().nullable().or(z.literal('')),
    bank_bsb: z.string().max(16).optional().nullable().or(z.literal('')),
    bank_account_number: z.string().max(32).optional().nullable().or(z.literal('')),
    bpay_biller_code: z.string().max(16).optional().nullable().or(z.literal('')),
    invoice_footer: z.string().max(1000).optional().nullable().or(z.literal('')),
    invoice_template: z.enum(['editorial', 'corporate', 'minimal', 'bold', 'sidebar', 'premium']).optional(),
    // Per-workspace SMS sender (Twilio alphanumeric id or +61 number).
    sms_sender_id: z.string().max(32).optional().nullable().or(z.literal('')),
  })
  .refine((data) => Object.keys(data).length > 0, { message: 'At least one field is required' });

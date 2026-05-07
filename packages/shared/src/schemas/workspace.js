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
  email: z.string().email('Invalid email').max(255).transform(v => v.toLowerCase().trim()),
  role: z.enum(['admin', 'member', 'viewer']).default('member'),
});

export const ChangeRoleSchema = z.object({
  role: z.enum(['admin', 'member', 'viewer']),
});

export const AcceptInviteSchema = z.object({
  token: z.string().min(1, 'Invite token is required'),
});

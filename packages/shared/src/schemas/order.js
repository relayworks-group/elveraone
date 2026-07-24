import { z } from 'zod';

export const OrderStatusEnum = ['pending', 'paid', 'cancelled', 'refunded'];
export const OrderChannelEnum = ['storefront', 'pos'];

export const OrderQuerySchema = z.object({
  q: z.string().trim().min(1).max(255).optional(),
  status: z.enum(['pending', 'paid', 'cancelled', 'refunded']).optional(),
  channel: z.enum(['storefront', 'pos']).optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().positive().max(200).optional().default(50),
});

export const OrderUpdateSchema = z.object({
  status: z.enum(['pending', 'paid', 'cancelled', 'refunded']).optional(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

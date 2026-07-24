import { z } from 'zod';

export const InvoiceStatusEnum = ['draft', 'sent', 'paid', 'void'];

export const InvoiceQuerySchema = z.object({
  q: z.string().trim().min(1).max(255).optional(),
  status: z.enum(['draft', 'sent', 'paid', 'void']).optional(),
  customer_id: z.string().length(26).optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().positive().max(200).optional().default(50),
});

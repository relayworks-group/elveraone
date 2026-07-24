import { z } from 'zod';

const Bool = z
  .union([z.boolean(), z.enum(['true', 'false'])])
  .transform((v) => (typeof v === 'string' ? v === 'true' : v));

/**
 * `months_of_cover` is the buffer the operator wants to keep on the shelf
 * relative to forward sales velocity. Forecast shortfall is computed as
 * `max(0, avg_monthly_sales * months_of_cover - stock_on_hand)`.
 */
export const InventoryQuerySchema = z.object({
  q: z.string().trim().min(1).max(255).optional(),
  low_stock_only: Bool.optional().default(false),
  months_of_cover: z.coerce.number().min(0).max(12).optional().default(1),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().positive().max(200).optional().default(50),
});

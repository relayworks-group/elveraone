import { z } from 'zod';

export const ProductCopySchema = z.object({
  name: z.string().trim().min(1, 'Product name is required').max(255),
  category: z.string().trim().max(120).optional(),
  sku: z.string().trim().max(64).optional(),
  current_description: z.string().trim().max(2000).optional(),
});

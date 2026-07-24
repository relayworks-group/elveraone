import { z } from 'zod';

// Optional storefront card image. `null` clears it.
const ImageUrl = z.string().trim().max(1024).url().nullable();

export const CategoryCreateSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(120),
  image_url: ImageUrl.optional(),
});

export const CategoryUpdateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  image_url: ImageUrl.optional(),
});

export const CategoryQuerySchema = z.object({
  q: z.string().trim().min(1).max(120).optional(),
});

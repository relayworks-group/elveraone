import { z } from 'zod';

export const CategoryCreateSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(120),
});

export const CategoryUpdateSchema = z.object({
  name: z.string().trim().min(1).max(120),
});

export const CategoryQuerySchema = z.object({
  q: z.string().trim().min(1).max(120).optional(),
});

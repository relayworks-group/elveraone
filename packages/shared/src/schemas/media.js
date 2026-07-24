import { z } from 'zod';

/**
 * Media library — workspace images uploaded once and reused across the
 * storefront (heroes, banners, galleries, category cards). Rows are
 * recorded AFTER the client's presigned-S3 PUT succeeds, so the library
 * only lists objects that actually exist.
 */

export const MediaAssetCreateSchema = z
  .object({
    name: z.string().trim().min(1).max(160),
    url: z.string().trim().url().max(1024),
    key: z.string().trim().min(1).max(512),
    content_type: z.string().trim().max(128).optional().nullable(),
    size: z
      .number()
      .int()
      .nonnegative()
      .max(50 * 1024 * 1024)
      .optional()
      .nullable(),
    width: z.number().int().positive().max(20000).optional().nullable(),
    height: z.number().int().positive().max(20000).optional().nullable(),
  })
  .strict();

export const MediaAssetUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(160),
  })
  .strict();

export const MediaAssetQuerySchema = z
  .object({
    q: z.string().trim().min(1).max(160).optional(),
  })
  .strict();

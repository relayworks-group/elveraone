import { z } from 'zod';

export const ALLOWED_IMAGE_CONTENT_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5MB

export const UploadPurposeSchema = z.enum(['avatar', 'workspace_logo']);

export const PresignUploadSchema = z.object({
  purpose: UploadPurposeSchema,
  content_type: z.enum(ALLOWED_IMAGE_CONTENT_TYPES, {
    errorMap: () => ({ message: 'Only PNG, JPEG, or WebP images are allowed' }),
  }),
  size: z
    .number()
    .int()
    .positive()
    .max(MAX_IMAGE_BYTES, `File must be 5MB or smaller`),
});

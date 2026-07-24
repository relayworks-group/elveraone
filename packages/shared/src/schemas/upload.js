import { z } from 'zod';

export const ALLOWED_IMAGE_CONTENT_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
// Invoice attachments may be PDFs or scanned-receipt images. We don't
// accept Office docs / archives — they're too risky to serve straight
// back from S3 and add a lot of mime-handling surface area.
export const ALLOWED_ATTACHMENT_CONTENT_TYPES = [...ALLOWED_IMAGE_CONTENT_TYPES, 'application/pdf'];
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5MB
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024; // 10MB — PDFs scan larger

export const UploadPurposeSchema = z.enum([
  'avatar',
  'workspace_logo',
  'product_image',
  'category_image',
  'store_asset',
  'invoice_attachment',
]);

// Per-purpose validation — invoice_attachment accepts PDFs as well as
// images and allows a larger 10MB cap; everything else is image-only
// and capped at 5MB. The superRefine surfaces a clean per-field error
// instead of a noisy union message.
export const PresignUploadSchema = z
  .object({
    purpose: UploadPurposeSchema,
    content_type: z.string().trim().min(1),
    size: z.number().int().positive(),
  })
  .superRefine((val, ctx) => {
    const isAttachment = val.purpose === 'invoice_attachment';
    const allowed = isAttachment ? ALLOWED_ATTACHMENT_CONTENT_TYPES : ALLOWED_IMAGE_CONTENT_TYPES;
    const maxBytes = isAttachment ? MAX_ATTACHMENT_BYTES : MAX_IMAGE_BYTES;
    if (!allowed.includes(val.content_type)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['content_type'],
        message: isAttachment
          ? 'Attachments must be PDF, PNG, JPEG, or WebP'
          : 'Only PNG, JPEG, or WebP images are allowed',
      });
    }
    if (val.size > maxBytes) {
      const mb = Math.floor(maxBytes / 1024 / 1024);
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['size'],
        message: `File must be ${mb}MB or smaller`,
      });
    }
  });

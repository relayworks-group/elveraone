import { z } from 'zod';
import { SectionInputSchema } from './store-document.js';

/**
 * Saved / reusable sections (EPIC 13.11).
 *
 * The payload carries a whole section node, validated against exactly the
 * same schema the page editor and the AI assistant are held to — so a
 * saved section can never contain something a page could not.
 */

export const SavedSectionCreateSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    section: SectionInputSchema,
  })
  .strict();

// Rename only. Re-saving the content is a new section, not an edit — an
// inserted copy is already independent, so mutating the source would
// silently diverge from every copy already on a page.
export const SavedSectionUpdateSchema = z
  .object({ name: z.string().trim().min(1).max(120) })
  .strict();

export const SavedSectionQuerySchema = z
  .object({
    q: z.string().trim().max(120).optional(),
    section_type: z.string().trim().max(40).optional(),
  })
  .strict();

import { z } from 'zod';

export const ProductCopySchema = z.object({
  name: z.string().trim().min(1, 'Product name is required').max(255),
  category: z.string().trim().max(120).optional(),
  sku: z.string().trim().max(64).optional(),
  current_description: z.string().trim().max(2000).optional(),
  // Key features/selling points the copy should work in (Jira 10.3
  // "name + bullet points").
  bullet_points: z.array(z.string().trim().min(1).max(200)).max(20).optional(),
});

// AI storefront edit request. The server loads the page, asks the LLM for a
// single structured action, and validates that action against the same block
// schemas the store-pages API uses before applying it.
export const AiStorefrontEditSchema = z.object({
  page_id: z.string().trim().length(26),
  instruction: z.string().trim().min(1, 'Tell the assistant what to change').max(1000),
  // The editor's current working blocks. Optional — the server falls back to
  // the page's stored blocks. Loosely typed (the server only reads id/type/data
  // and re-validates any block the AI produces).
  blocks: z.array(z.record(z.any())).max(200).optional(),
  // Where an added section should land (EPIC 13.16 — "generate at the
  // cursor"). Index into the section list; omitted means append. Clamped
  // server-side, so a stale index from a racing edit can't throw.
  insert_at: z.number().int().min(0).max(200).optional(),
});

// The section actions the LLM is allowed to emit. Anything else is rejected
// before it touches the page. `set_sections` rebuilds the whole page — used for
// broad "redesign the page" instructions a single-section action can't satisfy.
export const AI_STOREFRONT_ACTIONS = [
  'set_sections',
  'add_section',
  'update_section',
  'remove_section',
  'reorder_sections',
];

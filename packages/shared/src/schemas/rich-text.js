import { z } from 'zod';

/**
 * Portable rich-text document (EPIC 13.6).
 *
 * The editor authors with TipTap, but we never persist TipTap's output
 * verbatim and we never persist HTML. What lands in the database is this
 * allowlisted node/mark tree: a closed vocabulary of block nodes, inline
 * text, and formatting marks.
 *
 * The renderer maps nodes → JSX (see `RichText` in the storefront document
 * renderer) and never touches dangerouslySetInnerHTML, so there is no path
 * from stored content to executed markup. Sanitisation is therefore
 * structural rather than a filtering pass: anything the schema does not
 * name simply cannot be stored.
 *
 * Shape (TipTap-compatible, so `editor.getJSON()` round-trips):
 *   { type: 'doc', content: [
 *       { type: 'paragraph', content: [
 *           { type: 'text', text: 'Hi', marks: [{ type: 'bold' }] } ] } ] }
 */

// Depth is bounded by construction rather than z.lazy() so a hostile or
// buggy payload cannot make the parser recurse without limit. The deepest
// legitimate tree is doc > list > listItem > paragraph > text.
const MAX_DEPTH = 6;
/** Total nodes in one document — generous for page copy, far below a DoS. */
export const MAX_RICH_TEXT_NODES = 2000;

// Absolute http(s), mailto:, tel:, site-relative, or in-page anchor.
// Everything else — javascript:, data:, vbscript:, file: — is rejected.
const SAFE_HREF = /^(https?:\/\/|mailto:|tel:|\/|#)/i;

const LinkHref = z
  .string()
  .trim()
  .min(1)
  .max(1024)
  .regex(SAFE_HREF, 'Links must be http(s), mailto, tel, or start with / or #');

const MarkSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('bold') }).strict(),
  z.object({ type: z.literal('italic') }).strict(),
  z.object({ type: z.literal('underline') }).strict(),
  z.object({ type: z.literal('strike') }).strict(),
  z.object({ type: z.literal('code') }).strict(),
  z
    .object({
      type: z.literal('link'),
      attrs: z
        .object({
          href: LinkHref,
          // TipTap's Link extension always emits target/rel/class. They are
          // accepted so getJSON() round-trips, but the renderer ignores them
          // and emits its own rel="noopener noreferrer" — `class` is pinned
          // to null so no styling can ride in on stored content.
          target: z.enum(['_self', '_blank']).nullish().default('_blank'),
          rel: z.string().trim().max(64).nullish(),
          class: z.null().optional(),
        })
        .strict(),
    })
    .strict(),
]);

const TextNode = z
  .object({
    type: z.literal('text'),
    text: z.string().max(5000),
    marks: z.array(MarkSchema).max(8).optional(),
  })
  .strict();

const HardBreakNode = z
  .object({ type: z.literal('hardBreak'), attrs: z.object({}).strict().optional() })
  .strict();

/** Block nodes that may contain `child`, built one depth level at a time. */
function nodesAtDepth(depth) {
  if (depth <= 0) return z.discriminatedUnion('type', [TextNode, HardBreakNode]);
  const child = nodesAtDepth(depth - 1);
  const content = z.array(child).max(200);
  return z.discriminatedUnion('type', [
    TextNode,
    HardBreakNode,
    z
      .object({
        type: z.literal('paragraph'),
        attrs: z.object({}).strict().optional(),
        content: content.optional(),
      })
      .strict(),
    z
      .object({
        type: z.literal('heading'),
        // h1 belongs to the section heading block, not body copy.
        attrs: z.object({ level: z.number().int().min(2).max(4) }).strict(),
        content: content.optional(),
      })
      .strict(),
    z
      .object({
        type: z.literal('bulletList'),
        attrs: z.object({}).strict().optional(),
        content: content.optional(),
      })
      .strict(),
    z
      .object({
        type: z.literal('orderedList'),
        attrs: z
          .object({ start: z.number().int().min(1).max(999).optional() })
          .strict()
          .optional(),
        content: content.optional(),
      })
      .strict(),
    z
      .object({
        type: z.literal('listItem'),
        attrs: z.object({}).strict().optional(),
        content: content.optional(),
      })
      .strict(),
    z
      .object({
        type: z.literal('blockquote'),
        attrs: z.object({}).strict().optional(),
        content: content.optional(),
      })
      .strict(),
  ]);
}

function countNodes(node) {
  if (!node || typeof node !== 'object') return 0;
  let n = 1;
  for (const child of node.content || []) n += countNodes(child);
  return n;
}

/**
 * A rich-text document. Nullable/optional at every call site — a block that
 * has never been touched by the rich-text editor simply has no `doc`.
 */
export const RichTextDocSchema = z
  .object({
    type: z.literal('doc'),
    content: z.array(nodesAtDepth(MAX_DEPTH)).max(400).default([]),
  })
  .strict()
  .superRefine((doc, ctx) => {
    if (countNodes(doc) > MAX_RICH_TEXT_NODES) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Rich text is too large (max ${MAX_RICH_TEXT_NODES} nodes)`,
      });
    }
  });

// ─── Helpers (shared by the editor and the renderer) ────────────────

/** An empty document — what a fresh rich-text field starts from. */
export function emptyRichDoc() {
  return { type: 'doc', content: [] };
}

/**
 * Plain string → document. Used to seed the editor from blocks authored
 * before rich text existed, so upgrading a block never loses its copy.
 * Blank lines separate paragraphs; single newlines become hard breaks.
 */
export function plainToRichDoc(text) {
  const source = typeof text === 'string' ? text : '';
  if (!source.trim()) return emptyRichDoc();
  const content = source
    .split(/\n{2,}/)
    .map((para) => {
      const lines = para.split('\n');
      const nodes = [];
      lines.forEach((line, i) => {
        if (i > 0) nodes.push({ type: 'hardBreak' });
        if (line) nodes.push({ type: 'text', text: line });
      });
      return { type: 'paragraph', ...(nodes.length ? { content: nodes } : {}) };
    })
    .filter(Boolean);
  return { type: 'doc', content };
}

/**
 * Document → plain string. The `text` field on a rich-text-capable block is
 * kept as this mirror so AI prompts, SEO descriptions and search keep
 * working without every consumer having to understand the node tree.
 */
export function richTextToPlain(doc) {
  if (!doc || typeof doc !== 'object') return '';
  const out = [];
  const walk = (node, depth) => {
    if (!node || typeof node !== 'object') return;
    if (node.type === 'text') {
      out.push(node.text || '');
      return;
    }
    if (node.type === 'hardBreak') {
      out.push('\n');
      return;
    }
    for (const child of node.content || []) walk(child, depth + 1);
    // Paragraph-level nodes close with a blank line so plainToRichDoc()
    // (which splits on \n{2,}) round-trips back to the same structure.
    // List items are single-newline separated — they're one list, not
    // separate paragraphs.
    if (['paragraph', 'heading', 'blockquote'].includes(node.type)) out.push('\n\n');
    else if (node.type === 'listItem') out.push('\n');
  };
  walk(doc, 0);
  return out
    .join('')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** True when a doc carries no visible copy (so the renderer can skip it). */
export function isRichDocEmpty(doc) {
  return richTextToPlain(doc).length === 0;
}

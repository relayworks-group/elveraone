import { SECTION_TYPES, SectionInputSchema, sectionDefaults, AI_STOREFRONT_ACTIONS } from '@elvera/shared';
import { ValidationError } from '../../lib/errors.js';
import { generateId } from '../../lib/ids.js';

// Section types whose primary heading lives in a nested "heading" block rather
// than in settings.heading.
const HEADING_IN_BLOCK = new Set(['hero', 'rich_text', 'image_text']);

function describeSections(sections) {
  if (!sections?.length) return 'The page currently has no sections.';
  return sections.map((s, i) => `${i + 1}. id=${s.id} type=${s.type}`).join('\n');
}

export function buildStorefrontSystemPrompt(storeName = 'the store') {
  return `You are a storefront page designer. A page is an ordered list of SECTIONS.
Available section types: ${SECTION_TYPES.join(', ')}.

Return EXACTLY ONE action as a JSON object:
- {"action":"set_sections","sections":[<section>, ...],"summary":"..."}   // rebuild the WHOLE page
- {"action":"add_section","section":<section>,"summary":"..."}
- {"action":"update_section","section_id":"<existing id>", ...<section fields>, "summary":"..."}
- {"action":"remove_section","section_id":"<existing id>","summary":"..."}
- {"action":"reorder_sections","order":["<id>","<id>",...],"summary":"..."}

A <section> is a friendly content spec:
{"type":"<section type>","heading":"...","subheading":"...","cta_label":"...","cta_url":"/","items":[{"title":"...","body":"..."}]}
- heading/subheading: short, benefit-led copy (no lorem ipsum). Extra fields a
  section doesn't use are ignored.
- items: for "multicolumn" use {title, body}; for "faq" use {question, answer};
  for "testimonials" use {quote, author}; for "columns" use {title, body} —
  each item becomes one column (2-4 of them).
- Do NOT provide image URLs or product/category ids — leave those out; product,
  collection and gallery sections render sensible defaults.

For a broad request ("redesign / upgrade / make this look better"), return
set_sections with a COMPLETE home page, typically in this order:
hero → multicolumn (3 value props) → product_grid → image_text → testimonials → faq → newsletter.
Write real, on-brand copy for "${storeName}". For a small change, use a
single-section action. Return ONLY the JSON object, no prose.`;
}

export function buildStorefrontUserPrompt(sections, instruction, ctx = {}) {
  const header = [ctx.pageType ? `Page: ${ctx.pageType}` : null].filter(Boolean).join('\n');
  return `${header ? `${header}\n\n` : ''}Current sections (in order):\n${describeSections(sections)}\n\nInstruction: ${instruction}`;
}

// Inject the AI's friendly content into a section (a fresh default or an
// existing one). Only sets fields that were provided, into the slot each
// section type uses (nested block vs settings). Returns a new section object.
function applyContent(section, c = {}) {
  const s = structuredClone(section);
  s.settings = s.settings || {};
  s.blocks = Array.isArray(s.blocks) ? s.blocks : [];
  const setBlockText = (type, text) => {
    const b = s.blocks.find((x) => x.type === type);
    if (b) b.text = text;
  };

  if (typeof c.heading === 'string') {
    if (HEADING_IN_BLOCK.has(s.type)) setBlockText('heading', c.heading);
    else s.settings.heading = c.heading;
  }

  const body = typeof c.subheading === 'string' ? c.subheading : typeof c.body === 'string' ? c.body : null;
  if (body != null) {
    if (s.type === 'newsletter') s.settings.text = body;
    else if (s.type === 'countdown') s.settings.sublabel = body;
    else setBlockText('text', body);
  }

  if (typeof c.cta_label === 'string' || typeof c.cta_url === 'string') {
    const btn = s.blocks.find((x) => x.type === 'button');
    if (btn) {
      if (typeof c.cta_label === 'string') btn.text = c.cta_label;
      if (typeof c.cta_url === 'string') btn.href = c.cta_url;
    } else if (s.type === 'newsletter' && typeof c.cta_label === 'string') {
      s.settings.cta = c.cta_label;
    }
  }

  if (Array.isArray(c.items) && c.items.length) {
    const items = c.items.slice(0, 8);
    if (s.type === 'multicolumn') {
      s.blocks = items.map((it) => ({
        id: generateId(),
        type: 'icon_item',
        ic: typeof it.icon === 'string' ? it.icon : 'check',
        text: String(it.title || it.text || '').slice(0, 200),
        sub: String(it.body || it.sub || '').slice(0, 400),
      }));
    } else if (s.type === 'faq') {
      s.blocks = items.map((it) => ({
        id: generateId(),
        type: 'faq_item',
        q: String(it.question || it.title || '').slice(0, 300),
        a: String(it.answer || it.body || '').slice(0, 1000),
      }));
    } else if (s.type === 'testimonials') {
      s.blocks = items.map((it) => ({
        id: generateId(),
        type: 'quote',
        text: String(it.quote || it.body || '').slice(0, 500),
        name: String(it.author || it.name || '').slice(0, 120),
        role: String(it.role || '').slice(0, 120),
      }));
    } else if (s.type === 'columns') {
      // A columns section holds its children one level down; each item
      // becomes one column with a heading + body stack. The schema
      // requires 2-4 columns, so clamp rather than emit something that
      // would be silently dropped by buildSection().
      const cols = items.slice(0, 4);
      while (cols.length < 2) cols.push({});
      s.settings.cols = cols.map((it) => ({
        blocks: [
          {
            id: generateId(),
            type: 'heading',
            text: String(it.title || it.heading || '').slice(0, 200),
            size: 'sm',
          },
          { id: generateId(), type: 'text', text: String(it.body || it.text || '').slice(0, 1000) },
        ],
      }));
      s.settings.columns = Math.min(Math.max(2, cols.length), 4);
    }
  }
  return s;
}

// Build a valid section from a friendly spec: start from the type's defaults,
// inject the provided copy, validate. Returns the parsed section or null.
function buildSection(spec) {
  if (!spec || typeof spec !== 'object' || !SECTION_TYPES.includes(spec.type)) return null;
  const base = { ...sectionDefaults(spec.type), id: generateId() };
  const parsed = SectionInputSchema.safeParse(applyContent(base, spec));
  return parsed.success ? parsed.data : null;
}

/**
 * Pure transform on the editor's SECTION document. Validates the LLM's action
 * against the section schemas and returns the new section list. Never persists
 * and never produces an invalid section, so a malformed / out-of-allowlist
 * action changes nothing (Jira 10.2 acceptance).
 *
 * `insertAt` is the editor's cursor position for add_section (EPIC 13.16).
 * It is clamped rather than validated, so a stale index from an edit that
 * raced the LLM call appends instead of throwing.
 *
 * @returns {{ sections: Array, applied: string }}
 */
export function computeStorefrontSections(currentSections, action, { insertAt } = {}) {
  if (!action || typeof action !== 'object' || !AI_STOREFRONT_ACTIONS.includes(action.action)) {
    throw new ValidationError('The assistant returned an unsupported action');
  }
  const sections = Array.isArray(currentSections) ? currentSections : [];
  const byId = (id) => sections.find((s) => s.id === id);

  switch (action.action) {
    case 'set_sections': {
      if (!Array.isArray(action.sections) || action.sections.length === 0) {
        throw new ValidationError('The assistant returned no sections');
      }
      const built = action.sections.map(buildSection).filter(Boolean);
      if (!built.length) throw new ValidationError('The assistant did not propose any valid sections');
      return { sections: built, applied: 'set_sections' };
    }
    case 'add_section': {
      const built = buildSection(action.section);
      if (!built) throw new ValidationError('The assistant proposed an invalid section');
      const next = [...sections];
      const at = Number.isInteger(insertAt) ? Math.min(Math.max(0, insertAt), next.length) : next.length;
      next.splice(at, 0, built);
      return { sections: next, applied: 'add_section' };
    }
    case 'update_section': {
      const existing = action.section_id && byId(action.section_id);
      if (!existing) throw new ValidationError('The assistant referenced a section that does not exist');
      const parsed = SectionInputSchema.safeParse(applyContent(existing, action));
      if (!parsed.success) {
        throw new ValidationError('The assistant proposed an invalid change', parsed.error.flatten());
      }
      const next = sections.map((s) => (s.id === existing.id ? { ...parsed.data, id: existing.id } : s));
      return { sections: next, applied: 'update_section' };
    }
    case 'remove_section': {
      if (!action.section_id || !byId(action.section_id)) {
        throw new ValidationError('The assistant referenced a section that does not exist');
      }
      return { sections: sections.filter((s) => s.id !== action.section_id), applied: 'remove_section' };
    }
    case 'reorder_sections': {
      if (!Array.isArray(action.order)) {
        throw new ValidationError('The assistant returned an invalid order');
      }
      const ids = sections.map((s) => s.id);
      const known = new Set(ids);
      const seen = new Set();
      const requested = [];
      for (const id of action.order) {
        if (known.has(id) && !seen.has(id)) {
          requested.push(id);
          seen.add(id);
        }
      }
      if (!requested.length)
        throw new ValidationError('The assistant did not identify which sections to reorder');
      const map = new Map(sections.map((s) => [s.id, s]));
      const order = [...requested, ...ids.filter((id) => !seen.has(id))];
      return { sections: order.map((id) => map.get(id)), applied: 'reorder_sections' };
    }
    default:
      throw new ValidationError('The assistant returned an unsupported action');
  }
}

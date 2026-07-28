import { z } from 'zod';
import { RichTextDocSchema } from './rich-text.js';

/**
 * Storefront document model — the section/theme system from the design
 * prototype (Elvera_StoreFront_New), shared by the page editor, the API
 * validation layer, and the public renderer.
 *
 * Shape:
 *   store_settings.theme              → ThemeSchema (tokens: fonts, colour
 *                                       schemes s1–s4, button, radius, …)
 *   store_settings.announcement       → AnnouncementSchema (rotating bar)
 *   store_settings.storefront_header  → HeaderSchema (menu, sticky, icons)
 *   store_settings.storefront_footer  → FooterSchema (link columns)
 *   store_pages.blocks                → array of SectionSchema
 *
 * A SECTION is a horizontal band with a colour scheme, padding, width and
 * per-type `settings`; most sections contain an ordered list of small
 * BLOCKS (heading, text, button, quote, …). Commerce sections reference
 * real catalogue rows by id (product_ids / category_ids), never by copy.
 *
 * Legacy compatibility: pages saved by the original flat block editor
 * (`hero`, `products`, `text`, … with a `data` payload) are upgraded by
 * `normalizeDocument()` — readers call it everywhere, writers persist the
 * upgraded shape on next save.
 */

// ─── Shared scalars ─────────────────────────────────────────────────
const Hex = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{3,8}$/, 'Use a hex colour like #1A1714');
const Short = z.string().trim().max(255);
const Long = z.string().trim().max(10000);
const Href = z.string().trim().max(1024);
// Absolute URL, site-relative path, or empty (no image).
const ImageUrl = z
  .string()
  .trim()
  .max(1024)
  .url()
  .or(z.string().trim().max(1024).regex(/^\//))
  .or(z.literal(''));
const Ulid = z.string().trim().min(1).max(26);
const NodeId = z.string().trim().min(1).max(40); // ULIDs or editor temp-ids

export const SCHEME_IDS = ['s1', 's2', 's3', 's4'];
const SchemeId = z.enum(['s1', 's2', 's3', 's4']);

// ─── Theme ──────────────────────────────────────────────────────────
const ColorSchemeSchema = z
  .object({
    id: SchemeId,
    name: Short.optional().default(''),
    bg: Hex,
    text: Hex,
    muted: Hex,
    btnBg: Hex,
    btnText: Hex,
  })
  .strict();

export const ThemeSchema = z
  .object({
    headingFont: z.string().trim().min(1).max(64),
    bodyFont: z.string().trim().min(1).max(64),
    schemes: z.array(ColorSchemeSchema).length(4),
    button: z
      .object({
        radius: z.number().int().min(0).max(24),
        style: z.enum(['solid', 'outline']),
      })
      .strict(),
    radius: z.number().int().min(0).max(28),
    space: z.number().min(0.75).max(1.5),
    shadow: z.enum(['none', 'sm', 'md', 'lg']),
    container: z.number().int().min(960).max(1440),
    // Structural archetype for the repeating content sections (product grid,
    // testimonials, rich text, newsletter, collection list, multicolumn) so
    // themes read as genuinely different storefronts, not the same skeleton
    // recoloured. 'classic' keeps the original single-layout rendering.
    layoutStyle: z.enum(['classic', 'editorial', 'bold', 'minimal', 'soft']).default('classic'),
  })
  .strict();

export const DEFAULT_THEME = {
  headingFont: 'Newsreader',
  bodyFont: 'Plus Jakarta Sans',
  schemes: [
    {
      id: 's1',
      name: 'Paper',
      bg: '#FBF8F1',
      text: '#1A1714',
      muted: '#8A7B6B',
      btnBg: '#1A1714',
      btnText: '#FBF8F1',
    },
    {
      id: 's2',
      name: 'Linen',
      bg: '#F0EADC',
      text: '#1A1714',
      muted: '#8A7B6B',
      btnBg: '#1A1714',
      btnText: '#FBF8F1',
    },
    {
      id: 's3',
      name: 'Ink',
      bg: '#1A1714',
      text: '#F2E4D3',
      muted: '#B5A795',
      btnBg: '#F2E4D3',
      btnText: '#1A1714',
    },
    {
      id: 's4',
      name: 'Clay',
      bg: '#C2613D',
      text: '#FFF6EE',
      muted: '#F2D4C4',
      btnBg: '#FFF6EE',
      btnText: '#1A1714',
    },
  ],
  button: { radius: 10, style: 'solid' },
  radius: 14,
  space: 1,
  shadow: 'sm',
  container: 1200,
  layoutStyle: 'classic',
};

/**
 * The six design-system theme presets. Each is a complete ThemeSchema
 * value plus the legacy global_* fields kept in sync for surfaces that
 * still read them.
 */
export const THEME_PRESETS = [
  {
    id: 'aperture',
    name: 'Aperture',
    desc: 'Editorial serif on warm paper. For story-driven brands.',
    theme: {
      headingFont: 'Newsreader',
      bodyFont: 'Plus Jakarta Sans',
      schemes: [
        {
          id: 's1',
          name: 'Paper',
          bg: '#FBF8F1',
          text: '#1A1714',
          muted: '#8A7B6B',
          btnBg: '#1A1714',
          btnText: '#FBF8F1',
        },
        {
          id: 's2',
          name: 'Linen',
          bg: '#F0EADC',
          text: '#1A1714',
          muted: '#8A7B6B',
          btnBg: '#1A1714',
          btnText: '#FBF8F1',
        },
        {
          id: 's3',
          name: 'Ink',
          bg: '#1A1714',
          text: '#F2E4D3',
          muted: '#B5A795',
          btnBg: '#F2E4D3',
          btnText: '#1A1714',
        },
        {
          id: 's4',
          name: 'Clay',
          bg: '#C2613D',
          text: '#FFF6EE',
          muted: '#F2D4C4',
          btnBg: '#FFF6EE',
          btnText: '#1A1714',
        },
      ],
      button: { radius: 10, style: 'solid' },
      radius: 14,
      space: 1,
      shadow: 'sm',
      container: 1200,
    },
  },
  {
    id: 'vertex',
    name: 'Vertex',
    desc: 'Bold grotesk with an electric accent. Tech and streetwear.',
    theme: {
      headingFont: 'Space Grotesk',
      bodyFont: 'Inter',
      schemes: [
        {
          id: 's1',
          name: 'Cloud',
          bg: '#F4F6F9',
          text: '#0B1220',
          muted: '#5B6B82',
          btnBg: '#2F6BFF',
          btnText: '#FFFFFF',
        },
        {
          id: 's2',
          name: 'Mist',
          bg: '#E7ECF3',
          text: '#0B1220',
          muted: '#5B6B82',
          btnBg: '#2F6BFF',
          btnText: '#FFFFFF',
        },
        {
          id: 's3',
          name: 'Midnight',
          bg: '#0B1220',
          text: '#EAF0FA',
          muted: '#8CA0BE',
          btnBg: '#2F6BFF',
          btnText: '#FFFFFF',
        },
        {
          id: 's4',
          name: 'Electric',
          bg: '#2F6BFF',
          text: '#FFFFFF',
          muted: '#C9D8FF',
          btnBg: '#0B1220',
          btnText: '#FFFFFF',
        },
      ],
      button: { radius: 6, style: 'solid' },
      radius: 8,
      space: 1,
      shadow: 'md',
      container: 1280,
    },
  },
  {
    id: 'mono',
    name: 'Mono',
    desc: 'Minimal monochrome. Perfect for premium positioning.',
    theme: {
      headingFont: 'Inter',
      bodyFont: 'Inter',
      schemes: [
        {
          id: 's1',
          name: 'White',
          bg: '#FFFFFF',
          text: '#0A0A0A',
          muted: '#737373',
          btnBg: '#0A0A0A',
          btnText: '#FFFFFF',
        },
        {
          id: 's2',
          name: 'Smoke',
          bg: '#F4F4F4',
          text: '#0A0A0A',
          muted: '#737373',
          btnBg: '#0A0A0A',
          btnText: '#FFFFFF',
        },
        {
          id: 's3',
          name: 'Carbon',
          bg: '#0A0A0A',
          text: '#F5F5F5',
          muted: '#A3A3A3',
          btnBg: '#F5F5F5',
          btnText: '#0A0A0A',
        },
        {
          id: 's4',
          name: 'Steel',
          bg: '#262626',
          text: '#F5F5F5',
          muted: '#A3A3A3',
          btnBg: '#F5F5F5',
          btnText: '#0A0A0A',
        },
      ],
      button: { radius: 0, style: 'outline' },
      radius: 2,
      space: 1.1,
      shadow: 'none',
      container: 1140,
    },
  },
  {
    id: 'terra',
    name: 'Terra',
    desc: 'Warm earth tones and soft serifs. Craft, food, and roasters.',
    theme: {
      headingFont: 'Fraunces',
      bodyFont: 'Plus Jakarta Sans',
      schemes: [
        {
          id: 's1',
          name: 'Oat',
          bg: '#F6EFE3',
          text: '#2A1C12',
          muted: '#8A7259',
          btnBg: '#2A1C12',
          btnText: '#F6EFE3',
        },
        {
          id: 's2',
          name: 'Almond',
          bg: '#EADFCB',
          text: '#2A1C12',
          muted: '#8A7259',
          btnBg: '#2A1C12',
          btnText: '#F6EFE3',
        },
        {
          id: 's3',
          name: 'Cacao',
          bg: '#2A1C12',
          text: '#F1E5D3',
          muted: '#B59E83',
          btnBg: '#D98A4E',
          btnText: '#2A1C12',
        },
        {
          id: 's4',
          name: 'Honey',
          bg: '#D98A4E',
          text: '#2A1C12',
          muted: '#6E4A2A',
          btnBg: '#2A1C12',
          btnText: '#F6EFE3',
        },
      ],
      button: { radius: 24, style: 'solid' },
      radius: 18,
      space: 1.15,
      shadow: 'sm',
      container: 1200,
    },
  },
  {
    id: 'lumen',
    name: 'Lumen',
    desc: 'Luxe pearl and gold. Jewellery, beauty, and high-end gifting.',
    theme: {
      headingFont: 'DM Serif Display',
      bodyFont: 'Inter',
      schemes: [
        {
          id: 's1',
          name: 'Pearl',
          bg: '#F7F5F0',
          text: '#14130F',
          muted: '#7C7568',
          btnBg: '#14130F',
          btnText: '#F7F5F0',
        },
        {
          id: 's2',
          name: 'Champagne',
          bg: '#ECE6D8',
          text: '#14130F',
          muted: '#7C7568',
          btnBg: '#14130F',
          btnText: '#F7F5F0',
        },
        {
          id: 's3',
          name: 'Onyx',
          bg: '#14130F',
          text: '#EFEAE0',
          muted: '#9B937F',
          btnBg: '#B08D3E',
          btnText: '#14130F',
        },
        {
          id: 's4',
          name: 'Gold',
          bg: '#B08D3E',
          text: '#14130F',
          muted: '#5C4A1F',
          btnBg: '#14130F',
          btnText: '#F7F5F0',
        },
      ],
      button: { radius: 2, style: 'outline' },
      radius: 4,
      space: 1.2,
      shadow: 'none',
      container: 1140,
    },
  },
  {
    id: 'bloom',
    name: 'Bloom',
    desc: 'Playful grape and sunny accents. Kids, gifts, and fun brands.',
    theme: {
      headingFont: 'Plus Jakarta Sans',
      bodyFont: 'Plus Jakarta Sans',
      schemes: [
        {
          id: 's1',
          name: 'Bubble',
          bg: '#FFF7FB',
          text: '#3A2354',
          muted: '#8E7BA8',
          btnBg: '#4C2A85',
          btnText: '#FFFFFF',
        },
        {
          id: 's2',
          name: 'Mint',
          bg: '#EAF8F1',
          text: '#3A2354',
          muted: '#7BA895',
          btnBg: '#4C2A85',
          btnText: '#FFFFFF',
        },
        {
          id: 's3',
          name: 'Grape',
          bg: '#4C2A85',
          text: '#FFF4FB',
          muted: '#C9B4E8',
          btnBg: '#FFD166',
          btnText: '#3A2354',
        },
        {
          id: 's4',
          name: 'Sunny',
          bg: '#FFD166',
          text: '#3A2354',
          muted: '#8A6E2F',
          btnBg: '#4C2A85',
          btnText: '#FFFFFF',
        },
      ],
      button: { radius: 24, style: 'solid' },
      radius: 22,
      space: 1.05,
      shadow: 'md',
      container: 1200,
    },
  },
];

// ─── Announcement / header / footer ─────────────────────────────────
export const AnnouncementSchema = z
  .object({
    enabled: z.boolean().default(false),
    messages: z.array(Short.min(1)).max(5).default([]),
    href: Href.optional().default(''),
    scheme: SchemeId.default('s3'),
  })
  .strict();

export const HeaderSchema = z
  .object({
    sticky: z.boolean().default(true),
    showSearch: z.boolean().default(true),
    showCart: z.boolean().default(true),
    showAccount: z.boolean().default(true),
    // Structural header treatment: classic (logo left / menu+icons right),
    // center (centered logo with menu beneath), split (menu left of logo,
    // icons right), minimal (logo + a single menu trigger).
    layout: z.enum(['classic', 'center', 'split', 'minimal']).default('classic'),
    // Where the menu sits between the logo (left) and the icons (right).
    menuAlign: z.enum(['left', 'center', 'right']).default('right'),
    menu: z
      .array(z.object({ label: Short.min(1).max(48), href: Href }).strict())
      .max(12)
      .default([]),
  })
  .strict();

export const SOCIAL_PLATFORMS = ['facebook', 'instagram', 'youtube', 'twitter', 'linkedin'];

export const FooterSchema = z
  .object({
    layout: z.enum(['columns', 'minimal', 'brand']).default('columns'),
    scheme: SchemeId.default('s2'),
    tagline: Short.optional().default(''),
    columns: z
      .array(
        z
          .object({
            title: Short.max(48),
            links: z.array(z.object({ label: Short.min(1).max(64), href: Href }).strict()).max(10),
          })
          .strict(),
      )
      .max(3)
      .default([]),
    socials: z
      .array(
        z
          .object({
            platform: z.enum(['facebook', 'instagram', 'youtube', 'twitter', 'linkedin']),
            url: Href.min(1),
          })
          .strict(),
      )
      .max(6)
      .default([]),
    // Brand column shows store address / phone / email from settings.
    showContact: z.boolean().default(true),
    // Newsletter column — wired to the same subscribe endpoint as the
    // newsletter section.
    showNewsletter: z.boolean().default(true),
    showPayments: z.boolean().default(true),
    showBackToTop: z.boolean().default(true),
  })
  .strict();

// ─── Inner blocks ───────────────────────────────────────────────────
const blockBase = { id: NodeId.optional() };

const BLOCK_DEFS = {
  heading: z
    .object({
      ...blockBase,
      type: z.literal('heading'),
      text: Short,
      size: z.enum(['sm', 'md', 'xl']).default('xl'),
    })
    .strict(),
  // `doc` is the rich-text source of truth once the merchant has used the
  // formatting toolbar; `text` is kept as a plain mirror so AI prompts, SEO
  // fallbacks and search don't have to understand the node tree. Blocks
  // authored before EPIC 13.6 simply have no `doc` and render as before.
  text: z
    .object({
      ...blockBase,
      type: z.literal('text'),
      text: Long,
      doc: RichTextDocSchema.nullable().optional(),
    })
    .strict(),
  button: z
    .object({
      ...blockBase,
      type: z.literal('button'),
      text: Short.max(64),
      href: Href.optional().default(''),
      style: z.enum(['primary', 'ghost']).default('primary'),
    })
    .strict(),
  icon_item: z
    .object({
      ...blockBase,
      type: z.literal('icon_item'),
      ic: Short.max(32).default('check'),
      text: Short,
      sub: Short.optional().default(''),
    })
    .strict(),
  quote: z
    .object({
      ...blockBase,
      type: z.literal('quote'),
      text: Long,
      name: Short.optional().default(''),
      role: Short.optional().default(''),
    })
    .strict(),
  logo: z
    .object({
      ...blockBase,
      type: z.literal('logo'),
      text: Short.max(48),
      image: ImageUrl.optional().default(''),
    })
    .strict(),
  faq_item: z
    .object({ ...blockBase, type: z.literal('faq_item'), q: Short, a: Long.optional().default('') })
    .strict(),
  image: z
    .object({ ...blockBase, type: z.literal('image'), url: ImageUrl, alt: Short.optional().default('') })
    .strict(),
  slide: z
    .object({
      ...blockBase,
      type: z.literal('slide'),
      heading: Short.optional().default(''),
      text: Short.optional().default(''),
      cta: Short.max(64).optional().default(''),
      href: Href.optional().default(''),
      image: ImageUrl.optional().default(''),
      scheme: SchemeId.optional().default('s3'),
    })
    .strict(),
  field_text: z
    .object({
      ...blockBase,
      type: z.literal('field_text'),
      label: Short.max(64),
      ph: Short.max(64).optional().default(''),
      required: z.boolean().default(false),
    })
    .strict(),
  field_select: z
    .object({
      ...blockBase,
      type: z.literal('field_select'),
      label: Short.max(64),
      options: Long.optional().default(''),
      required: z.boolean().default(false),
    })
    .strict(),
  field_area: z
    .object({
      ...blockBase,
      type: z.literal('field_area'),
      label: Short.max(64),
      ph: Short.max(64).optional().default(''),
      required: z.boolean().default(false),
    })
    .strict(),
};

export const SECTION_BLOCK_TYPES = Object.keys(BLOCK_DEFS);
export const SectionBlockSchema = z.discriminatedUnion('type', Object.values(BLOCK_DEFS));

// ─── Sections ───────────────────────────────────────────────────────
// product_id may be '' while the merchant is still placing the pin — the
// renderer simply shows an unlinked marker until one is chosen.
const Hotspot = z
  .object({
    x: z.number().min(0).max(100),
    y: z.number().min(0).max(100),
    product_id: z.string().trim().max(26),
  })
  .strict();

// ─── Columns (EPIC 13.5) ────────────────────────────────────────────
// Which inner blocks may sit inside a column. Layout-ish blocks (slide,
// faq_item, the contact-form fields) belong to their own sections and are
// deliberately excluded — a column is for copy and media.
export const COLUMN_BLOCK_TYPES = ['heading', 'text', 'button', 'image', 'icon_item', 'quote'];

const ColumnSchema = z
  .object({
    blocks: z
      .array(SectionBlockSchema)
      .max(10)
      .default([])
      .refine((blocks) => blocks.every((b) => COLUMN_BLOCK_TYPES.includes(b.type)), {
        message: `Columns only accept: ${COLUMN_BLOCK_TYPES.join(', ')}`,
      }),
  })
  .strict();

/** Fresh 3-column row — the shape `cols` falls back to when absent. */
function defaultColumns() {
  return [{ blocks: [] }, { blocks: [] }, { blocks: [] }];
}

/**
 * Per-type settings schemas + which inner block types each section allows.
 * `allowed: []` means the section renders purely from settings.
 */
const SECTION_DEFS = {
  hero: {
    settings: z
      .object({
        align: z.enum(['left', 'center', 'right']).default('center'),
        verticalAlign: z.enum(['top', 'middle', 'bottom']).default('middle'),
        minH: z.number().int().min(200).max(900).default(440),
        image: ImageUrl.optional().default(''),
        overlay: z.number().int().min(0).max(85).default(45),
        // Structural treatment: center (classic banner), left (asymmetric
        // editorial), split / split-rev (copy beside a media panel), minimal
        // (quiet, type-only). The renderer derives sensible defaults per theme.
        layout: z.enum(['center', 'left', 'split', 'split-rev', 'minimal']).default('center'),
      })
      .strict(),
    allowed: ['heading', 'text', 'button'],
  },
  slideshow: {
    settings: z
      .object({
        autoplay: z.boolean().default(true),
        interval: z.number().int().min(2).max(15).default(5),
        minH: z.number().int().min(240).max(900).default(420),
      })
      .strict(),
    allowed: ['slide'],
  },
  image_banner: {
    settings: z
      .object({
        image: ImageUrl.optional().default(''),
        align: z.enum(['left', 'center', 'right']).default('center'),
        verticalAlign: z.enum(['top', 'middle', 'bottom']).default('middle'),
        overlay: z.number().int().min(0).max(85).default(35),
        minH: z.number().int().min(200).max(900).default(320),
      })
      .strict(),
    allowed: ['heading', 'text', 'button'],
  },
  video: {
    settings: z
      .object({
        url: Href.optional().default(''),
        aspect: z.enum(['16/9', '4/3', '21/9']).default('16/9'),
        heading: Short.optional().default(''),
      })
      .strict(),
    allowed: [],
  },
  gallery: {
    settings: z
      .object({
        eyebrow: Short.optional().default(''),
        heading: Short.optional().default(''),
        align: z.enum(['left', 'center']).default('center'),
        columns: z.number().int().min(2).max(5).default(3),
      })
      .strict(),
    allowed: ['image'],
  },
  image_text: {
    settings: z
      .object({
        image: ImageUrl.optional().default(''),
        imageSide: z.enum(['left', 'right']).default('left'),
      })
      .strict(),
    allowed: ['heading', 'text', 'button'],
  },
  countdown: {
    settings: z
      .object({
        heading: Short.optional().default('The drop ends soon'),
        sublabel: Short.optional().default(''),
        // ISO date — the renderer counts down to it client-side.
        deadline: z.string().trim().max(40).optional().default(''),
      })
      .strict(),
    allowed: ['button'],
  },
  marquee: {
    settings: z
      .object({
        text: Short.default('Free shipping over $50 — Australia-wide'),
        speed: z.number().int().min(5).max(60).default(24),
      })
      .strict(),
    allowed: [],
  },
  rich_text: {
    settings: z.object({ align: z.enum(['left', 'center']).default('center') }).strict(),
    allowed: ['heading', 'text', 'button'],
  },
  multicolumn: {
    settings: z
      .object({
        eyebrow: Short.optional().default(''),
        heading: Short.optional().default(''),
        align: z.enum(['left', 'center']).default('center'),
        columns: z.number().int().min(2).max(4).default(3),
      })
      .strict(),
    allowed: ['icon_item'],
  },
  // EPIC 13.5 — a genuine layout container. Children live under
  // `settings.cols[].blocks` rather than the flat `blocks` array so the
  // page model stays linear (one section = one entry) and the renderer and
  // inspector each recurse exactly one level, as the ticket requires.
  columns: {
    settings: z
      .object({
        eyebrow: Short.optional().default(''),
        heading: Short.optional().default(''),
        cols: z.array(ColumnSchema).min(2).max(4).default(defaultColumns),
        // Per-breakpoint column count — pairs with the responsive layer
        // below so a 3-up desktop row can stack on a phone.
        columns: z.number().int().min(2).max(4).default(3),
        columnsTablet: z.number().int().min(1).max(4).default(2),
        columnsMobile: z.number().int().min(1).max(2).default(1),
        gap: z.number().int().min(0).max(64).default(24),
        align: z.enum(['left', 'center']).default('left'),
        valign: z.enum(['top', 'middle', 'bottom']).default('top'),
      })
      .strict(),
    allowed: [],
  },
  collection_list: {
    settings: z
      .object({
        eyebrow: Short.optional().default(''),
        heading: Short.optional().default('Shop by category'),
        align: z.enum(['left', 'center']).default('left'),
        category_ids: z.array(Ulid).max(30).default([]),
        columns: z.number().int().min(2).max(4).default(3),
        // 'bento' makes the first card span 2×2 (editorial), 'uniform' a plain grid.
        layout: z.enum(['bento', 'uniform']).default('bento'),
      })
      .strict(),
    allowed: [],
  },
  product_grid: {
    settings: z
      .object({
        eyebrow: Short.optional().default(''),
        heading: Short.optional().default('Featured products'),
        align: z.enum(['left', 'center']).default('left'),
        // 'all' | 'category' | 'tag' bind to a live query and stay current
        // as the catalogue changes; 'manual' pins hand-picked ids (EPIC 13.14).
        source: z.enum(['all', 'category', 'tag', 'manual']).default('all'),
        category_id: z.string().trim().max(26).optional().default(''),
        tag: z.string().trim().max(60).optional().default(''),
        product_ids: z.array(Ulid).max(60).default([]),
        count: z.number().int().min(1).max(24).default(8),
        columns: z.number().int().min(2).max(6).default(4),
        sort: z.enum(['newest', 'price_asc', 'price_desc']).default('newest'),
        // Shown instead of an empty grid when the bound query matches
        // nothing, so a live-bound section degrades gracefully.
        emptyText: Short.optional().default('Nothing here just yet — check back soon.'),
      })
      .strict(),
    allowed: [],
  },
  featured_product: {
    settings: z
      .object({
        product_id: z.string().trim().max(26).optional().default(''),
        layout: z.enum(['split', 'stacked']).default('split'),
      })
      .strict(),
    allowed: [],
  },
  hotspot_image: {
    settings: z
      .object({ image: ImageUrl.optional().default(''), hotspots: z.array(Hotspot).max(40).default([]) })
      .strict(),
    allowed: [],
  },
  testimonials: {
    settings: z
      .object({
        eyebrow: Short.optional().default(''),
        heading: Short.optional().default('What customers say'),
        align: z.enum(['left', 'center']).default('center'),
      })
      .strict(),
    allowed: ['quote'],
  },
  logo_list: {
    settings: z.object({ heading: Short.optional().default('As seen in') }).strict(),
    allowed: ['logo'],
  },
  newsletter: {
    settings: z
      .object({
        eyebrow: Short.optional().default(''),
        heading: Short.optional().default('Join the list'),
        text: Short.optional().default('Early access to drops, restocks and subscriber-only offers.'),
        cta: Short.max(48).optional().default('Subscribe'),
      })
      .strict(),
    allowed: [],
  },
  faq: {
    settings: z
      .object({
        eyebrow: Short.optional().default(''),
        heading: Short.optional().default('Frequently asked'),
        align: z.enum(['left', 'center']).default('center'),
      })
      .strict(),
    allowed: ['faq_item'],
  },
  contact_form: {
    settings: z
      .object({
        heading: Short.optional().default('Get in touch'),
        email_to: z.string().trim().max(255).optional().default(''),
      })
      .strict(),
    allowed: ['field_text', 'field_select', 'field_area', 'button'],
  },
};

export const SECTION_TYPES = Object.keys(SECTION_DEFS);
export const SECTION_ALLOWED_BLOCKS = Object.fromEntries(
  Object.entries(SECTION_DEFS).map(([k, v]) => [k, v.allowed]),
);
export const SECTION_SETTINGS_SCHEMAS = Object.fromEntries(
  Object.entries(SECTION_DEFS).map(([k, v]) => [k, v.settings]),
);

// ─── Responsive overrides (EPIC 13.8) ───────────────────────────────
// Desktop values on the section itself are the base; tablet and mobile
// layers override only the keys they set. Additive and backward
// compatible — a section saved before this existed parses to `{}`.
export const BREAKPOINTS = ['desktop', 'tablet', 'mobile'];

// Only properties the renderer can actually honour per breakpoint. `width`
// (boxed/full) is deliberately absent: the container max-width is a theme
// token applied inside each section component, so a per-breakpoint value
// there would be a field that silently does nothing.
const ResponsiveOverride = z
  .object({
    scheme: SchemeId.optional(),
    padTop: z.number().int().min(0).max(160).optional(),
    padBottom: z.number().int().min(0).max(160).optional(),
    align: z.enum(['left', 'center']).optional(),
    hidden: z.boolean().optional(),
  })
  .strict();

const ResponsiveSchema = z
  .object({ tablet: ResponsiveOverride.optional(), mobile: ResponsiveOverride.optional() })
  .strict()
  .default({});

// ─── Visibility conditions (EPIC 13.15) ─────────────────────────────
// Display rules evaluated at render time by isSectionVisible(). Distinct
// from `hidden`, which is the merchant's manual on/off switch.
export const VISIBILITY_DEVICES = ['mobile', 'tablet', 'desktop'];

const VisibilitySchema = z
  .object({
    devices: z
      .array(z.enum(['mobile', 'tablet', 'desktop']))
      .max(3)
      .default(VISIBILITY_DEVICES),
    // ISO instants; '' means unbounded on that side.
    start: z.string().trim().max(40).default(''),
    end: z.string().trim().max(40).default(''),
    audience: z.enum(['all', 'guest', 'customer']).default('all'),
  })
  .strict()
  .default({});

function sectionSchemaFor(type, def) {
  const allowedBlocks = def.allowed.length
    ? z
        .array(SectionBlockSchema)
        .max(40)
        .default([])
        .refine((blocks) => blocks.every((b) => def.allowed.includes(b.type)), {
          message: `This section only accepts: ${def.allowed.join(', ')}`,
        })
    : z.array(SectionBlockSchema).max(0).default([]);
  return z
    .object({
      id: NodeId.optional(),
      type: z.literal(type),
      scheme: SchemeId.default('s1'),
      padTop: z.number().int().min(0).max(160).default(56),
      padBottom: z.number().int().min(0).max(160).default(56),
      width: z.enum(['boxed', 'full']).default('boxed'),
      hidden: z.boolean().default(false),
      responsive: ResponsiveSchema,
      visibility: VisibilitySchema,
      settings: def.settings.default({}),
      blocks: allowedBlocks,
    })
    .strict();
}

export const SectionInputSchema = z.discriminatedUnion(
  'type',
  Object.entries(SECTION_DEFS).map(([type, def]) => sectionSchemaFor(type, def)),
);

export const SectionDocumentSchema = z.array(SectionInputSchema).max(80);

// ─── Render-time resolution ─────────────────────────────────────────
// Both the editor canvas and the public site call these, so a rule can
// never mean two different things on the two surfaces. They are pure
// functions of (section, viewer context) — no React, no DOM.
//
// Division of labour with CSS: the storefront document is a CSS container
// (.sf-doc in storefront.css), so container queries already resolve
// breakpoints correctly in three places at once — real devices, the
// editor's device frames, and the scaled theme previews. Anything that
// depends on the RENDERED WIDTH therefore belongs in CSS, not here:
//
//   responsive style overrides → CSS custom properties + @container
//   device visibility rules    → @container-driven classes
//   schedule / audience rules  → sectionVisibility() below (width-free)
//
// resolveSection() is still the canonical merge — the inspector uses it to
// show what a breakpoint actually resolves to, and it is what the tests
// pin the semantics against.

/**
 * Merge the responsive layer for `breakpoint` onto the section's desktop
 * base and return a NEW section. Every downstream section component keeps
 * reading `section.scheme` / `.padTop` / `.settings.align` as before, so
 * the override costs exactly one call site in the renderer.
 *
 * Desktop values are the base; tablet and mobile override where set (they
 * do not cascade through one another).
 */
export function resolveSection(section, breakpoint = 'desktop') {
  if (!section || typeof section !== 'object') return section;
  const layer = breakpoint === 'desktop' ? null : section.responsive?.[breakpoint];
  if (!layer || Object.keys(layer).length === 0) return section;

  const { align, ...band } = layer;
  const next = { ...section };
  for (const [key, value] of Object.entries(band)) {
    if (value !== undefined) next[key] = value;
  }
  // `align` lives in per-type settings rather than on the band, but reads
  // as a layout property to merchants — so it is offered as an override
  // and folded back into settings here.
  if (align !== undefined && section.settings && 'align' in section.settings) {
    next.settings = { ...section.settings, align };
  }
  return next;
}

/**
 * Why a section is (not) rendered. The editor needs the reason so it can
 * keep a rule-hidden section on the canvas — otherwise scheduling a
 * section would make it uneditable — while the public site just drops it.
 *
 * `breakpoint` is OPTIONAL and defaults to null, meaning "device rules are
 * being handled by CSS" — which is how the renderer calls it, since
 * container queries resolve width correctly in the editor preview where
 * matchMedia would report the browser window instead. Pass an explicit
 * breakpoint when you want the device rule evaluated in JS too (the
 * inspector does this to answer "would this show on mobile?").
 *
 * Returns { visible, reason } where reason is one of:
 *   'hidden' | 'device' | 'schedule' | 'audience' | null
 */
export function sectionVisibility(section, { breakpoint = null, now, customer = null } = {}) {
  if (!section) return { visible: false, reason: 'hidden' };
  const resolved = resolveSection(section, breakpoint || 'desktop');
  if (resolved.hidden) return { visible: false, reason: 'hidden' };

  const v = section.visibility || {};
  if (breakpoint) {
    const devices = v.devices?.length ? v.devices : VISIBILITY_DEVICES;
    if (!devices.includes(breakpoint)) return { visible: false, reason: 'device' };
  }

  if (v.start || v.end) {
    const t = now instanceof Date ? now.getTime() : now ? new Date(now).getTime() : Date.now();
    const start = v.start ? Date.parse(v.start) : NaN;
    const end = v.end ? Date.parse(v.end) : NaN;
    // An unparseable bound is treated as "no bound" rather than hiding the
    // section — a typo in a date shouldn't blank part of a live storefront.
    if (Number.isFinite(start) && t < start) return { visible: false, reason: 'schedule' };
    if (Number.isFinite(end) && t > end) return { visible: false, reason: 'schedule' };
  }

  if (v.audience === 'customer' && !customer) return { visible: false, reason: 'audience' };
  if (v.audience === 'guest' && customer) return { visible: false, reason: 'audience' };

  return { visible: true, reason: null };
}

/** Boolean form of {@link sectionVisibility}. */
export function isSectionVisible(section, ctx) {
  return sectionVisibility(section, ctx).visible;
}

/**
 * The container-query classes that hide a section at particular widths, or
 * '' when it shows everywhere. Paired with the .sf-hide-* rules in
 * storefront.css, so the rule is evaluated against the RENDERED width and
 * is therefore correct inside the editor's device frames too.
 *
 * Two features land on the same mechanism because they mean the same
 * thing at render time: an explicit device rule (visibility.devices) and a
 * per-breakpoint `hidden` override (responsive.mobile.hidden).
 */
export function deviceVisibilityClass(section) {
  const hide = new Set();

  const devices = section?.visibility?.devices;
  if (Array.isArray(devices) && devices.length > 0 && devices.length < VISIBILITY_DEVICES.length) {
    for (const d of VISIBILITY_DEVICES) if (!devices.includes(d)) hide.add(d);
  }
  for (const bp of ['tablet', 'mobile']) {
    if (section?.responsive?.[bp]?.hidden) hide.add(bp);
  }

  return VISIBILITY_DEVICES.filter((d) => hide.has(d))
    .map((d) => `sf-hide-${d}`)
    .join(' ');
}

/**
 * The class that applies a per-breakpoint alignment override, or ''. Only
 * affects elements marked `.sf-alignable` (section headings and copy
 * stacks) — deliberately not card internals, where a merchant asking to
 * "centre this section on mobile" does not mean centring every price.
 */
export function alignOverrideClass(section) {
  return ['tablet', 'mobile']
    .map((bp) => {
      const align = section?.responsive?.[bp]?.align;
      return align ? `sf-align-${bp === 'tablet' ? 't' : 'm'}-${align}` : null;
    })
    .filter(Boolean)
    .join(' ');
}

/** True when any display rule is configured — drives the inspector badge. */
export function hasVisibilityRules(section) {
  const v = section?.visibility;
  if (!v) return false;
  return Boolean(
    v.start ||
    v.end ||
    (v.audience && v.audience !== 'all') ||
    (v.devices && v.devices.length > 0 && v.devices.length < VISIBILITY_DEVICES.length),
  );
}

/** True when a breakpoint layer sets at least one override. */
export function hasResponsiveOverrides(section, breakpoint) {
  const layer = section?.responsive?.[breakpoint];
  return Boolean(layer && Object.keys(layer).length > 0);
}

// ─── Legacy block → section conversion ──────────────────────────────
const LEGACY_TYPES = new Set([
  'hero',
  'products',
  'categories',
  'text',
  'image_text',
  'features',
  'featured_product',
  'faq',
  'hotspot_image',
]);

/** True when a node is from the original flat-block editor. */
export function isLegacyBlock(node) {
  return Boolean(node && typeof node === 'object' && LEGACY_TYPES.has(node.type) && 'data' in node);
}

let tempCounter = 0;
function tempId(prefix = 'n') {
  tempCounter += 1;
  return `tmp-${prefix}-${tempCounter.toString(36)}`;
}

function legacyToSection(node) {
  const d = node.data || {};
  const style = node.style || {};
  const base = {
    id: node.id,
    scheme: 's1',
    padTop: 56,
    padBottom: 56,
    width: 'boxed',
    hidden: false,
  };
  switch (node.type) {
    case 'hero':
      return {
        ...base,
        type: 'hero',
        scheme: style.bg_color ? 's1' : 's3',
        settings: {
          align: d.alignment || 'center',
          verticalAlign: ['top', 'middle', 'bottom'].includes(d.vertical_align) ? d.vertical_align : 'middle',
          minH: 440,
          image: d.image || '',
          overlay: d.image ? 45 : 0,
        },
        blocks: [
          d.heading ? { id: tempId('h'), type: 'heading', text: d.heading, size: 'xl' } : null,
          d.subheading ? { id: tempId('t'), type: 'text', text: d.subheading } : null,
          d.cta_label
            ? { id: tempId('b'), type: 'button', text: d.cta_label, href: d.cta_url || '', style: 'primary' }
            : null,
        ].filter(Boolean),
      };
    case 'products':
      return {
        ...base,
        type: 'product_grid',
        settings: {
          heading: d.heading || '',
          source: d.source || (Array.isArray(d.product_ids) && d.product_ids.length ? 'manual' : 'all'),
          category_id: d.category_id || '',
          product_ids: d.product_ids || [],
          // Legacy blocks allowed limit up to 60; the section schema caps at 24.
          count: Math.min(d.limit || 8, 24),
          columns: Math.min(Math.max(d.columns || 4, 2), 6),
          sort: ['price_asc', 'price_desc'].includes(d.sort_by) ? d.sort_by : 'newest',
        },
        blocks: [],
      };
    case 'categories':
      return {
        ...base,
        type: 'collection_list',
        settings: {
          heading: d.heading || 'Shop by category',
          category_ids: d.category_ids || [],
          columns: Math.min(Math.max(d.columns || 3, 2), 4),
        },
        blocks: [],
      };
    case 'text':
      return {
        ...base,
        type: 'rich_text',
        settings: { align: d.alignment === 'center' ? 'center' : 'left' },
        blocks: [
          d.heading ? { id: tempId('h'), type: 'heading', text: d.heading, size: 'md' } : null,
          d.body ? { id: tempId('t'), type: 'text', text: d.body } : null,
        ].filter(Boolean),
      };
    case 'image_text':
      return {
        ...base,
        type: 'image_text',
        settings: { image: d.image || '', imageSide: d.image_position === 'right' ? 'right' : 'left' },
        blocks: [
          d.heading ? { id: tempId('h'), type: 'heading', text: d.heading, size: 'md' } : null,
          d.body ? { id: tempId('t'), type: 'text', text: d.body } : null,
        ].filter(Boolean),
      };
    case 'features':
      return {
        ...base,
        type: 'multicolumn',
        settings: { heading: d.heading || '', columns: 3 },
        blocks: (d.items || []).map((it) => ({
          id: tempId('i'),
          type: 'icon_item',
          ic: it.icon || 'check',
          text: it.title || '',
          sub: it.body || '',
        })),
      };
    case 'featured_product':
      return {
        ...base,
        type: 'featured_product',
        settings: { product_id: d.product_id || '', layout: d.layout === 'stacked' ? 'stacked' : 'split' },
        blocks: [],
      };
    case 'faq':
      return {
        ...base,
        type: 'faq',
        settings: { heading: d.heading || 'Frequently asked' },
        blocks: (d.items || []).map((it) => ({
          id: tempId('q'),
          type: 'faq_item',
          q: it.question || '',
          a: it.answer || '',
        })),
      };
    case 'hotspot_image':
      return {
        ...base,
        type: 'hotspot_image',
        settings: { image: d.image || '', hotspots: d.hotspots || [] },
        blocks: [],
      };
    default:
      return null;
  }
}

/**
 * Upgrade a stored page document to the section model. Section nodes pass
 * through (with schema defaults applied loosely); legacy flat blocks are
 * converted; unknown nodes are dropped. Always returns a new array.
 */
export function normalizeDocument(nodes) {
  if (!Array.isArray(nodes)) return [];
  const out = [];
  for (const node of nodes) {
    if (!node || typeof node !== 'object') continue;
    if (isLegacyBlock(node)) {
      const section = legacyToSection(node);
      if (section) out.push(section);
      continue;
    }
    if (SECTION_DEFS[node.type]) {
      out.push({
        scheme: 's1',
        padTop: 56,
        padBottom: 56,
        width: 'boxed',
        hidden: false,
        responsive: {},
        visibility: {},
        settings: {},
        blocks: [],
        ...node,
      });
    }
  }
  return out;
}

// ─── Editor factories ───────────────────────────────────────────────
/** Starter content per section type — what the Add-section picker inserts. */
export function sectionDefaults(type) {
  const mk = (settings = {}, blocks = [], extra = {}) => ({
    id: tempId('s'),
    type,
    scheme: 's1',
    padTop: 56,
    padBottom: 56,
    width: 'boxed',
    hidden: false,
    responsive: {},
    visibility: {},
    settings,
    blocks,
    ...extra,
  });
  switch (type) {
    case 'hero':
      return mk(
        { align: 'center', minH: 440, image: '', overlay: 45 },
        [
          { id: tempId('h'), type: 'heading', text: 'A bold headline', size: 'xl' },
          { id: tempId('t'), type: 'text', text: 'Explain the offer in one sentence.' },
          { id: tempId('b'), type: 'button', text: 'Shop now', href: '/', style: 'primary' },
        ],
        { scheme: 's3' },
      );
    case 'slideshow':
      return mk({ autoplay: true, interval: 5, minH: 420 }, [
        {
          id: tempId('sl'),
          type: 'slide',
          heading: 'New season',
          text: 'Fresh arrivals are in.',
          cta: 'Shop new',
          href: '/',
          image: '',
          scheme: 's3',
        },
        {
          id: tempId('sl'),
          type: 'slide',
          heading: 'Bestsellers',
          text: 'The ones everyone loves.',
          cta: 'Browse',
          href: '/',
          image: '',
          scheme: 's4',
        },
      ]);
    case 'image_banner':
      return mk(
        { image: '', align: 'center', overlay: 35, minH: 320 },
        [
          { id: tempId('h'), type: 'heading', text: 'Tell your story', size: 'md' },
          { id: tempId('b'), type: 'button', text: 'Learn more', href: '/', style: 'ghost' },
        ],
        { scheme: 's2', width: 'full' },
      );
    case 'video':
      return mk({ url: '', aspect: '16/9', heading: '' });
    case 'gallery':
      return mk({ heading: 'Gallery', columns: 3 }, [
        { id: tempId('im'), type: 'image', url: '', alt: '' },
        { id: tempId('im'), type: 'image', url: '', alt: '' },
        { id: tempId('im'), type: 'image', url: '', alt: '' },
      ]);
    case 'image_text':
      return mk({ image: '', imageSide: 'left' }, [
        { id: tempId('h'), type: 'heading', text: 'Side by side', size: 'md' },
        { id: tempId('t'), type: 'text', text: 'A paragraph next to an image.' },
      ]);
    case 'countdown':
      return mk(
        {
          heading: 'The drop ends soon',
          sublabel: 'Limited stock — once it’s gone, it’s gone.',
          deadline: '',
        },
        [{ id: tempId('b'), type: 'button', text: 'Shop the drop', href: '/', style: 'primary' }],
        { scheme: 's4' },
      );
    case 'marquee':
      return mk({ text: 'Free shipping over $50 — Australia-wide', speed: 24 }, [], {
        scheme: 's4',
        padTop: 0,
        padBottom: 0,
        width: 'full',
      });
    case 'rich_text':
      return mk({ align: 'center' }, [
        { id: tempId('h'), type: 'heading', text: 'About us', size: 'md' },
        { id: tempId('t'), type: 'text', text: 'Write your story here.' },
      ]);
    case 'multicolumn':
      return mk(
        { eyebrow: 'Why shop with us', heading: 'Made to be loved', columns: 3 },
        [
          {
            id: tempId('i'),
            type: 'icon_item',
            ic: 'truck',
            text: 'Free shipping over $50',
            sub: 'Australia-wide.',
          },
          {
            id: tempId('i'),
            type: 'icon_item',
            ic: 'refresh',
            text: 'Easy returns',
            sub: '30 days, no questions.',
          },
          {
            id: tempId('i'),
            type: 'icon_item',
            ic: 'shield',
            text: 'Secure checkout',
            sub: 'Stripe-powered.',
          },
        ],
        { scheme: 's2' },
      );
    case 'columns':
      return mk({
        eyebrow: '',
        heading: '',
        cols: [
          {
            blocks: [
              { id: tempId('h'), type: 'heading', text: 'Column one', size: 'sm' },
              { id: tempId('t'), type: 'text', text: 'Drop copy, an image or a button in here.' },
            ],
          },
          {
            blocks: [
              { id: tempId('h'), type: 'heading', text: 'Column two', size: 'sm' },
              { id: tempId('t'), type: 'text', text: 'Each column holds its own stack of blocks.' },
            ],
          },
          {
            blocks: [
              { id: tempId('h'), type: 'heading', text: 'Column three', size: 'sm' },
              { id: tempId('t'), type: 'text', text: 'Columns stack on smaller screens.' },
            ],
          },
        ],
        columns: 3,
        columnsTablet: 2,
        columnsMobile: 1,
        gap: 24,
        align: 'left',
        valign: 'top',
      });
    case 'collection_list':
      return mk({
        eyebrow: 'Shop by category',
        heading: 'Find your favourites',
        category_ids: [],
        columns: 3,
        layout: 'bento',
      });
    case 'product_grid':
      return mk({
        eyebrow: 'Featured',
        heading: 'This week’s bestsellers',
        source: 'all',
        category_id: '',
        tag: '',
        product_ids: [],
        count: 8,
        columns: 4,
        sort: 'newest',
        emptyText: 'Nothing here just yet — check back soon.',
      });
    case 'featured_product':
      return mk({ product_id: '', layout: 'split' }, [], { scheme: 's2' });
    case 'hotspot_image':
      return mk({ image: '', hotspots: [] });
    case 'testimonials':
      return mk(
        { eyebrow: 'What people say', heading: 'Loved by customers' },
        [
          {
            id: tempId('q'),
            type: 'quote',
            text: 'Quality you can taste. My order arrived in two days.',
            name: 'Alex P.',
            role: 'Verified buyer',
          },
          {
            id: tempId('q'),
            type: 'quote',
            text: 'The best customer service I’ve had from an online store.',
            name: 'Sam W.',
            role: 'Verified buyer',
          },
        ],
        { scheme: 's2' },
      );
    case 'logo_list':
      return mk({ heading: 'As seen in' }, [
        { id: tempId('l'), type: 'logo', text: 'BROADSHEET', image: '' },
        { id: tempId('l'), type: 'logo', text: 'GOURMET', image: '' },
        { id: tempId('l'), type: 'logo', text: 'URBAN LIST', image: '' },
      ]);
    case 'newsletter':
      return mk(
        {
          eyebrow: 'Stay in the loop',
          heading: 'Join the list',
          text: 'Early access to drops, restocks and subscriber-only offers.',
          cta: 'Subscribe',
        },
        [],
        { scheme: 's4' },
      );
    case 'faq':
      return mk({ heading: 'Frequently asked' }, [
        {
          id: tempId('q'),
          type: 'faq_item',
          q: 'How fast is shipping?',
          a: '1–3 business days within Australia.',
        },
        { id: tempId('q'), type: 'faq_item', q: 'Can I return an item?', a: 'Yes — 30 days, no questions.' },
      ]);
    case 'contact_form':
      return mk({ heading: 'Get in touch', email_to: '' }, [
        { id: tempId('f'), type: 'field_text', label: 'Name', ph: 'Your name', required: true },
        { id: tempId('f'), type: 'field_text', label: 'Email', ph: 'you@example.com', required: true },
        { id: tempId('f'), type: 'field_area', label: 'Message', ph: 'How can we help?', required: true },
        { id: tempId('b'), type: 'button', text: 'Send message', href: '', style: 'primary' },
      ]);
    default:
      return mk();
  }
}

// ─── Public engagement payloads ─────────────────────────────────────
// Newsletter + contact-form submissions from the public storefront. Both
// land in the workspace's Customers (tagged / with an inbound note).
export const NewsletterSubscribeSchema = z
  .object({ email: z.string().trim().toLowerCase().email().max(255) })
  .strict();

export const ContactSubmitSchema = z
  .object({
    fields: z
      .record(z.string().trim().min(1).max(120), z.string().trim().max(2000))
      .refine((f) => Object.keys(f).length >= 1 && Object.keys(f).length <= 12, {
        message: 'Between 1 and 12 fields',
      }),
  })
  .strict();

/** Starter inner block for the inspector's "Add block" button. */
export function blockDefaults(type) {
  switch (type) {
    case 'heading':
      return { id: tempId('h'), type, text: 'Heading', size: 'md' };
    case 'text':
      return { id: tempId('t'), type, text: 'Write something…' };
    case 'button':
      return { id: tempId('b'), type, text: 'Button', href: '/', style: 'primary' };
    case 'icon_item':
      return { id: tempId('i'), type, ic: 'check', text: 'New feature', sub: '' };
    case 'quote':
      return { id: tempId('q'), type, text: 'A kind word from a customer.', name: '', role: '' };
    case 'logo':
      return { id: tempId('l'), type, text: 'LOGO', image: '' };
    case 'faq_item':
      return { id: tempId('q'), type, q: 'New question?', a: '' };
    case 'image':
      return { id: tempId('im'), type, url: '', alt: '' };
    case 'slide':
      return {
        id: tempId('sl'),
        type,
        heading: 'New slide',
        text: '',
        cta: '',
        href: '',
        image: '',
        scheme: 's3',
      };
    case 'field_text':
      return { id: tempId('f'), type, label: 'Field', ph: '', required: false };
    case 'field_select':
      return { id: tempId('f'), type, label: 'Choose one', options: 'Option A\nOption B', required: false };
    case 'field_area':
      return { id: tempId('f'), type, label: 'Message', ph: '', required: false };
    default:
      return { id: tempId('n'), type };
  }
}

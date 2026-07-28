import { z } from 'zod';
import {
  SectionInputSchema,
  ThemeSchema,
  AnnouncementSchema,
  HeaderSchema,
  FooterSchema,
} from './store-document.js';

const ShortText = z.string().trim().max(255);
const LongText = z.string().trim().max(10000);
const Alignment = z.enum(['left', 'center', 'right']).default('left');
const Columns = z.number().int().min(1).max(6).default(3);
const ImagePosition = z.enum(['left', 'right']).default('left');

// Allows '' (no link) — the renderer hides the CTA when empty.
const HrefSchema = z.string().trim().min(1).max(1024).or(z.literal(''));
const ImageUrlSchema = z.string().trim().max(1024).url().or(z.literal(''));

const VerticalAlignment = z.enum(['top', 'middle', 'bottom']).default('middle');
const HeroBlockData = z
  .object({
    heading: ShortText.optional().default(''),
    subheading: ShortText.optional().default(''),
    image: ImageUrlSchema.optional().default(''),
    cta_label: ShortText.optional().default(''),
    cta_url: HrefSchema.optional().default(''),
    alignment: Alignment.optional(),
    vertical_align: VerticalAlignment.optional(),
  })
  .strict();

const ProductsBlockData = z
  .object({
    heading: ShortText.optional().default(''),
    // Where the grid draws from:
    //   'all'      → whole catalogue, ordered by sort_by
    //   'category' → products in `category_id`, ordered by sort_by
    //   'manual'   → exactly the picked `product_ids`
    // Older blocks have no `source`; the renderer infers manual when
    // product_ids is non-empty, otherwise 'all' — same behaviour as before.
    source: z.enum(['all', 'category', 'manual']).optional(),
    category_id: z.string().trim().max(26).optional().default(''),
    // Empty array → show curated / latest defaults. The storefront renderer
    // applies the fallback; the editor just persists what the user picked.
    product_ids: z.array(z.string().trim().min(1).max(26)).max(60).optional().default([]),
    columns: Columns.optional(),
    limit: z.number().int().min(1).max(60).optional().default(8),
    sort_by: z.enum(['newest', 'price_asc', 'price_desc', 'manual']).optional().default('newest'),
  })
  .strict();

const CategoriesBlockData = z
  .object({
    heading: ShortText.optional().default(''),
    category_ids: z.array(z.string().trim().min(1).max(26)).max(30).optional().default([]),
    columns: Columns.optional(),
  })
  .strict();

const TextBlockData = z
  .object({
    heading: ShortText.optional().default(''),
    body: LongText.optional().default(''),
    alignment: Alignment.optional(),
  })
  .strict();

const ImageTextBlockData = z
  .object({
    heading: ShortText.optional().default(''),
    body: LongText.optional().default(''),
    image: ImageUrlSchema.optional().default(''),
    image_position: ImagePosition.optional(),
  })
  .strict();

const FeaturesBlockData = z
  .object({
    heading: ShortText.optional().default(''),
    items: z
      .array(
        z
          .object({
            icon: ShortText.optional().default(''),
            title: ShortText.optional().default(''),
            body: LongText.optional().default(''),
          })
          .strict(),
      )
      .max(24)
      .optional()
      .default([]),
  })
  .strict();

const FeaturedProductBlockData = z
  .object({
    product_id: z.string().trim().min(1).max(26),
    layout: z.enum(['split', 'stacked']).optional().default('split'),
  })
  .strict();

const FaqBlockData = z
  .object({
    heading: ShortText.optional().default(''),
    items: z
      .array(
        z
          .object({
            question: ShortText,
            answer: LongText.optional().default(''),
          })
          .strict(),
      )
      .max(50)
      .optional()
      .default([]),
  })
  .strict();

const HotspotImageBlockData = z
  .object({
    image: ImageUrlSchema,
    hotspots: z
      .array(
        z
          .object({
            // Percentages of the image dimensions (0-100). Renderer maps to
            // absolute pixels on the client.
            x: z.number().min(0).max(100),
            y: z.number().min(0).max(100),
            product_id: z.string().trim().min(1).max(26),
          })
          .strict(),
      )
      .max(40)
      .optional()
      .default([]),
  })
  .strict();

export const BLOCK_TYPES = [
  'hero',
  'products',
  'categories',
  'text',
  'image_text',
  'features',
  'featured_product',
  'faq',
  'hotspot_image',
];

export const BlockTypeEnum = z.enum(BLOCK_TYPES);

// Per-block visual overrides — bg/text colour, type, alignment, height.
// Editor-driven; the renderer maps these to inline style. Stored as a
// sibling of `data` so the discriminated-union `data` schemas can stay
// strict.
export const BlockStyleSchema = z
  .object({
    bg_color: z.string().trim().max(32).optional(),
    text_color: z.string().trim().max(32).optional(),
    font_family: z.string().trim().max(64).optional(),
    font_size: z.string().trim().max(32).optional(),
    align: z.enum(['left', 'center', 'right']).optional(),
    height: z.string().trim().max(16).optional(),
    padding_y: z.string().trim().max(16).optional(),
  })
  .strict()
  .nullable()
  .optional();

const BlockId = z.string().trim().min(1).max(26);

// Discriminated union by `type` — zod uses the discriminator to route
// validation to the correct `data` shape, giving a clean error path.
// `style` is a sibling of `data` so per-type data schemas can stay strict.
export const BlockSchema = z.discriminatedUnion('type', [
  z.object({ id: BlockId, type: z.literal('hero'), data: HeroBlockData, style: BlockStyleSchema }),
  z.object({ id: BlockId, type: z.literal('products'), data: ProductsBlockData, style: BlockStyleSchema }),
  z.object({
    id: BlockId,
    type: z.literal('categories'),
    data: CategoriesBlockData,
    style: BlockStyleSchema,
  }),
  z.object({ id: BlockId, type: z.literal('text'), data: TextBlockData, style: BlockStyleSchema }),
  z.object({ id: BlockId, type: z.literal('image_text'), data: ImageTextBlockData, style: BlockStyleSchema }),
  z.object({ id: BlockId, type: z.literal('features'), data: FeaturesBlockData, style: BlockStyleSchema }),
  z.object({
    id: BlockId,
    type: z.literal('featured_product'),
    data: FeaturedProductBlockData,
    style: BlockStyleSchema,
  }),
  z.object({ id: BlockId, type: z.literal('faq'), data: FaqBlockData, style: BlockStyleSchema }),
  z.object({
    id: BlockId,
    type: z.literal('hotspot_image'),
    data: HotspotImageBlockData,
    style: BlockStyleSchema,
  }),
]);

// New / incoming blocks (POST): no id yet, the server issues one.
export const BlockInputSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('hero'), data: HeroBlockData, style: BlockStyleSchema }),
  z.object({ type: z.literal('products'), data: ProductsBlockData, style: BlockStyleSchema }),
  z.object({ type: z.literal('categories'), data: CategoriesBlockData, style: BlockStyleSchema }),
  z.object({ type: z.literal('text'), data: TextBlockData, style: BlockStyleSchema }),
  z.object({ type: z.literal('image_text'), data: ImageTextBlockData, style: BlockStyleSchema }),
  z.object({ type: z.literal('features'), data: FeaturesBlockData, style: BlockStyleSchema }),
  z.object({ type: z.literal('featured_product'), data: FeaturedProductBlockData, style: BlockStyleSchema }),
  z.object({ type: z.literal('faq'), data: FaqBlockData, style: BlockStyleSchema }),
  z.object({ type: z.literal('hotspot_image'), data: HotspotImageBlockData, style: BlockStyleSchema }),
]);

// PATCH on a block sends just the new `data` payload; we look up the
// existing block's type and validate against the matching data schema.
export const BLOCK_DATA_SCHEMAS = {
  hero: HeroBlockData,
  products: ProductsBlockData,
  categories: CategoriesBlockData,
  text: TextBlockData,
  image_text: ImageTextBlockData,
  features: FeaturesBlockData,
  featured_product: FeaturedProductBlockData,
  faq: FaqBlockData,
  hotspot_image: HotspotImageBlockData,
};

// ─── Page schemas ───
export const PageTypeEnum = z.enum(['home', 'category', 'product', 'cart', 'checkout', 'custom']);

const SlugSchema = z
  .string()
  .trim()
  .max(160)
  .regex(/^[a-z0-9-]*$/, 'Use lowercase letters, digits or dashes only')
  .default('');

// Per-page SEO overrides (EPIC 13.10). Empty string is a meaningful value
// — it means "clear this override and fall back to the store default" —
// so these are nullable/optional rather than defaulted. Widths match the
// store_settings columns the values fall back to.
const SeoTitle = z.string().trim().max(160).nullable().optional();
const SeoDescription = z.string().trim().max(320).nullable().optional();
const OgImageUrl = z
  .string()
  .trim()
  .max(1024)
  .url()
  .or(z.string().trim().max(1024).regex(/^\//))
  .or(z.literal(''))
  .nullable()
  .optional();

// A page node is either a SECTION (the current document model) or a
// legacy flat block (kept readable so old pages stay editable; readers
// upgrade them via normalizeDocument()).
export const PageNodeSchema = z.union([SectionInputSchema, BlockInputSchema]);

export const CreateStorePageSchema = z
  .object({
    page_type: PageTypeEnum,
    slug: SlugSchema.optional(),
    title: z.string().trim().max(255).optional().default(''),
    blocks: z.array(PageNodeSchema).max(200).optional().default([]),
    is_published: z.boolean().optional().default(true),
    seo_title: SeoTitle,
    seo_description: SeoDescription,
    og_image_url: OgImageUrl,
  })
  .strict()
  .superRefine((val, ctx) => {
    if (val.page_type === 'custom' && (!val.slug || val.slug.length < 1)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Custom pages require a slug',
        path: ['slug'],
      });
    }
  });

// PATCH: any subset; `blocks` (when provided) is the full replacement array.
// Individual-block routes are the granular path; PATCHing `blocks` replaces
// the whole array atomically.
export const UpdateStorePageSchema = z
  .object({
    slug: SlugSchema.optional(),
    title: z.string().trim().max(255).optional(),
    blocks: z.array(PageNodeSchema).max(200).optional(),
    is_published: z.boolean().optional(),
    seo_title: SeoTitle,
    seo_description: SeoDescription,
    og_image_url: OgImageUrl,
  })
  .strict();

export const StorePageQuerySchema = z
  .object({
    page_type: PageTypeEnum.optional(),
  })
  .strict();

// Single-block CRUD payloads.
export const AppendBlockSchema = BlockInputSchema;
export const UpdateBlockSchema = z
  .object({
    // Required so we can look up the schema to validate `data` against.
    data: z.record(z.unknown()),
  })
  .strict();

export const ReorderBlocksSchema = z
  .object({
    block_ids: z.array(z.string().trim().min(1).max(26)).min(1).max(200),
  })
  .strict();

// ─── Page versions ───

export const VersionStatusEnum = z.enum(['live', 'draft', 'archived']);

// Chrome a working version carries so a theme redesign can be staged
// without touching the live store. NULL = inherit live store_settings.
export const VersionChromeSchema = z
  .object({
    theme: ThemeSchema.nullable().optional(),
    announcement: AnnouncementSchema.nullable().optional(),
    storefront_header: HeaderSchema.nullable().optional(),
    storefront_footer: FooterSchema.nullable().optional(),
  })
  .strict()
  .nullable();

export const CreateStorePageVersionSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    from_version_id: z.string().trim().min(1).max(26).optional(),
    chrome: VersionChromeSchema.optional(),
  })
  .strict();

export const UpdateStorePageVersionSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    blocks: z.array(PageNodeSchema).max(200).optional(),
    chrome: VersionChromeSchema.optional(),
  })
  .strict();

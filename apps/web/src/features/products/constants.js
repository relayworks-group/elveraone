import { I } from '@/components/ui/icon';

// Suggested tags — autocomplete in the editor. Free-form; users can add their own.
export const SUGGESTED_TAGS = [
  'Bestseller',
  'New arrival',
  'On sale',
  'Featured',
  'Staff pick',
  'Limited edition',
  'Seasonal',
  'Gift idea',
  'Award winner',
  'Single origin',
  'Decaf',
  'Vegan',
  'Local',
];

// Stable tone mapping for known tags so the same tag always reads the same
// across list/table/form. Unknown tags fall back to slate.
export const TAG_TONES = {
  Bestseller: 'amber',
  'New arrival': 'green',
  'On sale': 'red',
  Featured: 'purple',
  'Staff pick': 'blue',
  'Limited edition': 'pink',
  Seasonal: 'orange',
  'Gift idea': 'cyan',
  'Award winner': 'amber',
  'Single origin': 'slate',
  Decaf: 'slate',
  Vegan: 'green',
  Local: 'slate',
};

// Channel definitions used by both the editor (Visibility section, big
// rows) and the table/grid (compact chips). `field` is the column name on
// the product row; `short` is the 1–2 char label used by ChannelChips.
export const CHANNELS = [
  {
    id: 'website',
    field: 'visible_website',
    label: 'Website',
    short: 'W',
    icon: I.store,
    desc: 'Visible on your public online store.',
  },
  {
    id: 'pos',
    field: 'visible_pos',
    label: 'POS',
    short: 'P',
    icon: I.printer,
    desc: 'Available in the POS app and counter terminals.',
  },
  {
    id: 'wholesale',
    field: 'visible_wholesale',
    label: 'Wholesale',
    short: 'Wh',
    icon: I.building,
    desc: 'In wholesale price lists for B2B customers.',
  },
];

// Helpers — these read directly off the product row (server returns the
// three `visible_*` columns) so callers don't need to know the field names.
export function channelsOf(product) {
  return {
    website: !!product?.visible_website,
    pos: !!product?.visible_pos,
    wholesale: !!product?.visible_wholesale,
  };
}

export function channelCount(product) {
  const c = channelsOf(product);
  return (c.website ? 1 : 0) + (c.pos ? 1 : 0) + (c.wholesale ? 1 : 0);
}

export function isLive(product) {
  return channelCount(product) > 0;
}

// Stock status — only meaningful for tracked products.
export function stockStatus(product) {
  if (!product?.track_inventory) return 'untracked';
  const qty = product.stock_quantity ?? 0;
  const reorder = product.low_stock_threshold;
  if (qty === 0) return 'out';
  if (reorder != null && qty <= reorder) return 'low';
  return 'in';
}

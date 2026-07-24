import { db } from '../../db/models/index.js';
import { NotFoundError } from '../../lib/errors.js';
import { storeSettingsRepository } from './store-settings.repository.js';
import { invalidateStorefront } from '../../lib/cache.js';

const { Workspace } = db;

// Defaults match the migration column defaults. Centralised here so the
// "auto-create on first GET" path produces a row identical to what the DB
// would default to if the columns were filled in directly.
function defaultsForWorkspace(workspace) {
  return {
    workspace_id: workspace.id,
    store_name: workspace.name || '',
    store_tagline: null,
    store_logo: workspace.logo_url || null,
    store_logo_size: '48px',
    custom_domain: null,
    store_address: null,
    store_phone: null,
    store_email: null,
    abn_acn: null,
    gst_registered: true,
    global_font: 'Roboto',
    global_heading_color: '#000000',
    global_body_color: '#000000',
    payment_methods: {
      stripe_enabled: false,
      stripe_key: null,
      paypal_enabled: false,
      paypal_email: null,
      afterpay_enabled: false,
      apple_pay_enabled: false,
      google_pay_enabled: false,
      zip_enabled: false,
    },
    navigation_links: [],
    footer_text: null,
    seo_title: null,
    seo_description: null,
    og_image_url: null,
    integrations: null,
    alias_domains: [],
    shipping_zones: [],
    free_shipping_threshold: null,
    guest_checkout_enabled: true,
  };
}

// PATCH treats `null` as "clear this field" and `undefined` as "leave alone".
// We also normalise empty strings to null for nullable text columns so the
// UI can clear a value by submitting an empty input.
const NULLABLE_TEXT_FIELDS = new Set([
  'store_tagline',
  'store_logo',
  'custom_domain',
  'store_address',
  'store_phone',
  'store_email',
  'abn_acn',
  'footer_text',
  'seo_title',
  'seo_description',
  'og_image_url',
]);

function normalisePatch(data) {
  const out = {};
  for (const [k, v] of Object.entries(data)) {
    if (v === undefined) continue;
    if (NULLABLE_TEXT_FIELDS.has(k) && v === '') out[k] = null;
    else out[k] = v;
  }
  return out;
}

export const storeSettingsService = {
  async get(workspaceId) {
    const row = await storeSettingsRepository.findByWorkspace(workspaceId);
    if (row) return row;

    const workspace = await Workspace.findByPk(workspaceId);
    if (!workspace) throw new NotFoundError('Workspace');
    return storeSettingsRepository.create(defaultsForWorkspace(workspace));
  },

  async update(workspaceId, data) {
    const existing = await this.get(workspaceId);
    const patch = normalisePatch(data);
    if (Object.keys(patch).length === 0) return existing;
    await storeSettingsRepository.update(workspaceId, patch);
    const workspace = await Workspace.findByPk(workspaceId);
    await invalidateStorefront({ workspaceId, slug: workspace?.slug });
    return storeSettingsRepository.findByWorkspace(workspaceId);
  },
};

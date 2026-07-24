// Turn an API error from the standard `api()` client into a user-readable
// message. The API returns 422 with
//   { error: { code: 'validation_error', message: 'Validation failed',
//              details: <zod.flatten()> } }
// which the client bubbles up as an Error with .code / .details / .message.
//
// "Validation failed" alone tells the user nothing. This helper digs into
// the flattened zod output and surfaces the first concrete problem
// ("Title is required", "Image URL must be a valid URL"), falling back to
// counting issues when paths are deeply nested (e.g. blocks[2].data.image).

const FRIENDLY_FIELD_NAMES = {
  // Storefront pages
  blocks: 'A block',
  title: 'Title',
  slug: 'URL slug',
  is_published: 'Publish state',
  // Store settings
  store_name: 'Store name',
  store_email: 'Contact email',
  store_logo: 'Logo URL',
  custom_domain: 'Custom domain',
  navigation_links: 'Navigation',
  payment_methods: 'Payment methods',
  shipping_zones: 'Shipping zones',
  // Products
  name: 'Name',
  sku: 'SKU',
  price: 'Price',
  sale_price: 'Sale price',
  stock_quantity: 'Stock quantity',
  // Discounts
  code: 'Code',
  value: 'Value',
  expiry_date: 'Expiry date',
  applies_to: 'Scope',
  // Invoices
  customer_name: 'Customer',
  customer_email: 'Customer email',
  customer_address: 'Customer address',
  issue_date: 'Issue date',
  due_date: 'Due date',
  terms: 'Terms',
  notes: 'Notes',
  items: 'Line items',
  quantity: 'Quantity',
  rate: 'Rate',
  description: 'Description',
  product_id: 'Product',
  gst_status: 'GST status',
  invoice_template: 'Invoice template',
};

function humanise(name) {
  if (!name) return 'Field';
  if (FRIENDLY_FIELD_NAMES[name]) return FRIENDLY_FIELD_NAMES[name];
  return name.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
}

/**
 * @param {Error & { code?: string, details?: any, status?: number }} err
 * @param {string} [fallback]  Message to use when the error is non-validation
 *                             (5xx, network, etc.). Default: err.message or
 *                             a generic 'Something went wrong'.
 * @returns {string}
 */
export function explainError(err, fallback) {
  const generic = fallback || err?.message || 'Something went wrong';

  if (!err || err.code !== 'validation_error') return generic;

  const d = err.details || {};
  const fieldErrors = d.fieldErrors || {};
  const formErrors = Array.isArray(d.formErrors) ? d.formErrors : [];

  const entries = Object.entries(fieldErrors).filter(([, v]) => Array.isArray(v) && v.length > 0);

  if (entries.length > 0) {
    const [field, msgs] = entries[0];
    const label = humanise(field);
    const msg = String(msgs[0]).replace(/^./, (c) => c.toLowerCase());
    const more = entries.length - 1;
    return more > 0
      ? `${label}: ${msg} (and ${more} other ${more === 1 ? 'issue' : 'issues'})`
      : `${label}: ${msg}`;
  }

  if (formErrors.length > 0) return formErrors[0];

  // Validation failed but the details are empty/deeply-nested — common with
  // discriminated unions on the blocks array. Be honest, not silent.
  return 'Some fields need attention. Check the editor for highlighted errors.';
}

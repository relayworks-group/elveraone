import { db } from '../../db/models/index.js';
import { NotFoundError } from '../../lib/errors.js';

const { Workspace, StoreSettings } = db;

// Lowercase the host and strip the port. Leaves IPv6 brackets in place; we
// never expect IPv6 host headers from a real storefront.
function normaliseHost(raw) {
  if (!raw) return null;
  const host = String(raw).toLowerCase().split(':')[0].trim();
  return host || null;
}

// Tenant resolution for /v1/public/* — never reads from the request body.
//
// Resolution order:
//   1. Host header → match `store_settings.custom_domain`
//   2. X-Storefront-Slug header → match `workspaces.slug`
//   3. Explicit `slug` path param (used by GET /stores/:slug)
//
// Returns a small projection — never the raw Workspace or StoreSettings
// row, since those carry internal-only columns.
export async function resolveStorefront(req, { explicitSlug } = {}) {
  // Path param wins if the caller passed it (GET /stores/:slug). Otherwise
  // try Host header, then the explicit slug header.
  if (explicitSlug) {
    const ws = await Workspace.findOne({ where: { slug: explicitSlug } });
    if (!ws) throw new NotFoundError('Store');
    return loadProjection(ws);
  }

  const host = normaliseHost(req.headers.host);
  if (host) {
    const settings = await StoreSettings.findOne({ where: { custom_domain: host } });
    if (settings) {
      const ws = await Workspace.findByPk(settings.workspace_id);
      if (ws) return loadProjection(ws, settings);
    }
  }

  const slugHeader = req.headers['x-storefront-slug'];
  if (slugHeader && typeof slugHeader === 'string') {
    const ws = await Workspace.findOne({ where: { slug: slugHeader.trim() } });
    if (ws) return loadProjection(ws);
  }

  throw new NotFoundError('Store');
}

async function loadProjection(workspace, prefetchedSettings) {
  const settings =
    prefetchedSettings || (await StoreSettings.findOne({ where: { workspace_id: workspace.id } }));
  return {
    workspace_id: workspace.id,
    slug: workspace.slug,
    settings,
  };
}

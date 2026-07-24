import { build } from 'esbuild';
import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, resolve } from 'node:path';

// The API renders the *same* React invoice templates the web app uses. To avoid
// depending on apps/web/src at runtime (production deploys ship apps/api alone),
// the templates are pre-bundled at build time into a committed, self-contained
// module — `npm run pdf:bundle` regenerates it. React is left external and
// resolved from the API's own node_modules (pinned to the web's React 18).

const here = dirname(fileURLToPath(import.meta.url));
const WEB_SRC = resolve(here, '../../../../../web/src');
const ENTRY = resolve(WEB_SRC, 'features/invoices/InvoiceTemplates.jsx');
// Committed, deploy-portable bundle (preferred at runtime).
const BUNDLE = resolve(here, 'invoice-templates.bundle.mjs');
// Dev-only fallback build target (gitignored) when web src is present.
const RUNTIME_OUT = resolve(here, '.generated/invoice-templates.mjs');

/**
 * Bundle apps/web's InvoiceTemplates.jsx into a Node-loadable ESM module.
 * Requires apps/web/src to be present — run on the build machine / in CI.
 * @param {string} [outfile]
 * @returns {Promise<string>} the written path
 */
export async function buildBundle(outfile = BUNDLE) {
  await build({
    entryPoints: [ENTRY],
    outfile,
    bundle: true,
    format: 'esm',
    platform: 'node',
    jsx: 'automatic',
    external: ['react', 'react-dom', 'react/jsx-runtime'],
    alias: { '@': WEB_SRC },
    logLevel: 'silent',
  });
  return outfile;
}

let cached;

/**
 * Import the invoice template module. Prefers the committed pre-built bundle so
 * it works on hosts without apps/web/src; falls back to building from source in
 * development. Cached for the process lifetime.
 * @returns {Promise<{ InvoiceTemplate: Function, INVOICE_TEMPLATES: Array }>}
 */
export async function loadInvoiceTemplates() {
  if (cached) return cached;
  if (existsSync(BUNDLE)) {
    cached = await import(pathToFileURL(BUNDLE).href);
    return cached;
  }
  await buildBundle(RUNTIME_OUT);
  cached = await import(pathToFileURL(RUNTIME_OUT).href);
  return cached;
}

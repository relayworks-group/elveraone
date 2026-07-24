import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadInvoiceTemplates } from './build-templates.js';

const here = dirname(fileURLToPath(import.meta.url));
const CSS_FILE = resolve(here, 'invoice-print.css');

let cssCache;
async function printCss() {
  if (cssCache == null) cssCache = await readFile(CSS_FILE, 'utf8');
  return cssCache;
}

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

function balanceFor(invoice) {
  return round2(Number(invoice?.total ?? 0) - Number(invoice?.paid_amount ?? 0));
}
function daysOverdue(invoice) {
  if (!invoice?.due_date) return 0;
  if (['paid', 'draft', 'void'].includes(invoice.status)) return 0;
  const due = new Date(invoice.due_date);
  if (Number.isNaN(due.getTime())) return 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const d = Math.floor((today.getTime() - due.getTime()) / 86_400_000);
  return d > 0 ? d : 0;
}

const FONTS_HREF =
  'https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400..700;1,6..72,400..600' +
  '&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;700' +
  '&family=Fraunces:ital,opsz,wght@0,9..144,400..700;1,9..144,400..600&display=swap';

/**
 * Build a self-contained A4 HTML document that renders the chosen invoice
 * template with the merchant's real data + branding. Fed to headless Chrome
 * for an exact-match PDF.
 * @returns {Promise<string>}
 */
export async function buildInvoiceHtml({ invoice, workspace, businessSettings }) {
  const { InvoiceTemplate } = await loadInvoiceTemplates();
  const template = businessSettings?.invoice_template || 'editorial';
  const balance = balanceFor(invoice);
  const od = daysOverdue(invoice);

  const markup = renderToStaticMarkup(
    createElement(InvoiceTemplate, { template, invoice, businessSettings, workspace, balance, od }),
  );
  const css = await printCss();

  // A4 @ 96dpi = 794px wide. The template is designed to that width; the page
  // height is sized to the rendered content (see chrome.js) so there's no
  // trailing white space, hence no fixed sheet height here.
  return `<!doctype html>
<html lang="en-AU">
<head>
<meta charset="utf-8" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link rel="stylesheet" href="${FONTS_HREF}" />
<style>${css}</style>
<style>
  @page { margin: 0; }
  html, body { margin: 0; padding: 0; background: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  #sheet { width: 794px; margin: 0 auto; background: #fff; }
  #sheet img { max-width: 100%; }
</style>
</head>
<body>
<div id="sheet">${markup}</div>
</body>
</html>`;
}

import { logger } from '../../../lib/logger.js';
import { renderInvoicePdfKit } from '../invoice-pdf.js';
import { buildInvoiceHtml } from './invoice-html.js';
import { chromeAvailable, htmlToPdf } from './chrome.js';

/**
 * Render an invoice PDF. Prefers the exact renderer (headless Chrome printing
 * the real React template) so the PDF matches the on-screen design; falls back
 * to the self-contained PDFKit renderer when Chrome is unavailable or a render
 * fails, so invoicing never breaks on a missing browser.
 *
 * @param {{ invoice: object, workspace: object, businessSettings?: object|null, logoBuffer?: Buffer|null }} args
 * @returns {Promise<{ buffer: Buffer, engine: 'chrome' | 'pdfkit' }>}
 */
export async function renderInvoicePdf(args) {
  if (chromeAvailable()) {
    try {
      const html = await buildInvoiceHtml(args);
      const buffer = await htmlToPdf(html);
      return { buffer, engine: 'chrome' };
    } catch (err) {
      logger.warn({ err }, 'invoice pdf: chrome render failed, falling back to pdfkit');
    }
  }
  return { buffer: await renderInvoicePdfKit(args), engine: 'pdfkit' };
}

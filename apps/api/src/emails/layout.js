import { config } from '../lib/config.js';

export const appBaseUrl = () => (config.corsAllowlist[0] || 'https://app.elveraone.com').replace(/\/+$/, '');

export function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function money(n, currency = 'AUD') {
  return new Intl.NumberFormat('en-AU', { style: 'currency', currency }).format(Number(n) || 0);
}

/**
 * Shared HTML+text email shell. Templates supply the inner content and an
 * optional footer; this owns the doctype, responsive table wrapper, hidden
 * preheader, and base typography so every Elvera email looks consistent.
 *
 * @param {{ title: string, preheader?: string, contentHtml: string, footerHtml?: string }} parts
 */
export function renderLayout({ title, preheader = '', contentHtml, footerHtml = '' }) {
  return `<!DOCTYPE html>
<html lang="en" dir="ltr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0; padding:0; background-color:#fafaf8; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;">
  ${preheader ? `<div style="display:none; max-height:0; overflow:hidden;">${escapeHtml(preheader)}</div>` : ''}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
    <tr><td align="center" style="padding:48px 24px 64px;">
      <table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="width:100%; max-width:560px;">
        ${contentHtml}
        ${footerHtml ? `<tr><td style="padding:28px 8px 0 8px; color:#94a3b8; font-size:12px; line-height:1.65;">${footerHtml}</td></tr>` : ''}
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

/**
 * Marketing footer with the platform disclosure + a working unsubscribe
 * link. Required on every commercial (non-transactional) message under the
 * AU Spam Act 2003.
 */
export function marketingFooter({ storeName, unsubscribeUrl }) {
  return `Sent by ${escapeHtml(storeName)} via <a href="${appBaseUrl()}" style="color:#475569; text-decoration:none;">Elvera</a>.
    <br><br>
    You're receiving this because you opted in to updates from ${escapeHtml(storeName)}.
    <a href="${escapeHtml(unsubscribeUrl)}" style="color:#475569;">Unsubscribe</a>.`;
}

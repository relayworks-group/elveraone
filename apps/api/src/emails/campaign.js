import { LEGAL_ENTITY_LINE } from './legal.js';

/** Strip tags for the plain-text alternative of an HTML body. */
function toPlainText(html) {
  return String(html || '')
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|li)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Marketing / campaign email wrapper. Unlike the transactional templates
 * (welcome, verification, …) whose footer states that account emails cannot
 * be unsubscribed, this template REQUIRES an `unsubscribeUrl` and renders a
 * working one-click unsubscribe link — legally required for marketing sends.
 *
 * `bodyHtml` is the merchant's message (already token-substituted by
 * `renderTemplate`). It may be HTML or plain text; plain text still renders
 * acceptably inside the content container.
 *
 * @param {{ subject: string, bodyHtml: string, unsubscribeUrl: string }} data
 * @returns {{ subject: string, html: string, text: string }}
 */
export function buildCampaignEmail({ subject, bodyHtml, unsubscribeUrl }) {
  const year = new Date().getFullYear();
  const safeSubject = subject || 'A message from our store';

  const html = `<!DOCTYPE html>
<html lang="en" dir="ltr" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="x-apple-disable-message-reformatting">
  <title>${safeSubject}</title>
</head>
<body style="margin:0; padding:0; background-color:#fafaf8; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#fafaf8;">
    <tr>
      <td align="center" style="padding:48px 24px 72px;">
        <table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="width:100%; max-width:560px;">
          <tr>
            <td style="background:#ffffff; border:1px solid #e8ebef; border-radius:14px; padding:32px;">
              <div style="font-size:15px; line-height:1.7; color:#1f2937;">
                ${bodyHtml || ''}
              </div>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:28px 0 20px;"><tr><td style="border-top:1px solid #e8ebef; line-height:0; font-size:0;">&nbsp;</td></tr></table>
              <p style="margin:0 0 6px; font-size:11px; line-height:1.6; color:#94a3b8;">${LEGAL_ENTITY_LINE}</p>
              <p style="margin:0; font-size:12px; line-height:1.6; color:#94a3b8;">
                You are receiving this because you subscribed to updates.
                <a href="${unsubscribeUrl}" style="color:#64748b; text-decoration:underline;">Unsubscribe</a>.
              </p>
              <p style="margin:8px 0 0; font-size:11px; color:#cbd5e1;">&copy; ${year} ElveraOne</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    toPlainText(bodyHtml),
    '',
    '—',
    'You are receiving this because you subscribed to updates.',
    `Unsubscribe: ${unsubscribeUrl}`,
    '',
    LEGAL_ENTITY_LINE,
    `(c) ${year} ElveraOne`,
  ].join('\n');

  return { subject: safeSubject, html, text };
}

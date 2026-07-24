import { renderLayout, marketingFooter, escapeHtml } from './layout.js';

// Turn an already-personalized plain-text body into HTML paragraphs.
// Blank lines separate paragraphs; single newlines become <br>.
function bodyToHtml(text) {
  return String(text || '')
    .split(/\n{2,}/)
    .map(
      (para) =>
        `<p style="margin:0 0 16px 0; font-size:15px; line-height:1.6; color:#0f172a;">${escapeHtml(
          para,
        ).replace(/\n/g, '<br>')}</p>`,
    )
    .join('\n');
}

/**
 * Marketing-campaign email. The merchant authors plain text (with
 * {{variables}} already substituted upstream); we wrap it in the shared
 * layout and attach the compliant unsubscribe footer.
 *
 * @param {{ subject: string, body: string, storeName: string, unsubscribeUrl: string }} data
 * @returns {{ subject: string, html: string, text: string }}
 */
export function buildCampaignEmail({ subject, body, storeName, unsubscribeUrl }) {
  const contentHtml = `<tr><td>${bodyToHtml(body)}</td></tr>`;
  const html = renderLayout({
    title: subject,
    preheader: String(body || '')
      .replace(/\s+/g, ' ')
      .slice(0, 120),
    contentHtml,
    footerHtml: marketingFooter({ storeName, unsubscribeUrl }),
  });

  const text = `${body}\n\n—\nUnsubscribe: ${unsubscribeUrl}`;
  return { subject, html, text };
}

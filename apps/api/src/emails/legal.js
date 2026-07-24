/** Platform legal entity line for transactional email footers. */
export const LEGAL_ENTITY_LINE = 'LDMA GROUP PTY LIMITED trading as ElveraOne | ABN 22 653 714 884';

/**
 * @param {{ year: number, tagline?: string }} opts
 * @returns {string}
 */
export function emailFooterHtml({ year, tagline }) {
  const taglineBlock = tagline
    ? `<p style="margin:0 0 6px;font-size:12px;line-height:1.6;color:#94a3b8;">${tagline}</p>\n`
    : '';
  return `${taglineBlock}<p style="margin:0 0 6px;font-size:11px;line-height:1.6;color:#94a3b8;">${LEGAL_ENTITY_LINE}</p>
<p style="margin:0;font-size:12px;color:#cbd5e1;">&copy; ${year} ElveraOne. All rights reserved.</p>`;
}

/**
 * @param {{ year: number, tagline?: string }} opts
 * @returns {string}
 */
export function emailFooterText({ year, tagline }) {
  const lines = [];
  if (tagline) lines.push(tagline, '');
  lines.push(LEGAL_ENTITY_LINE, `(c) ${year} ElveraOne`);
  return lines.join('\n');
}

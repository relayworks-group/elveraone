import { renderLayout, escapeHtml, money, appBaseUrl } from './layout.js';

const METHOD_LABEL = { card: 'Card', cash: 'Cash' };

function formatDate(value) {
  const d = value ? new Date(value) : new Date();
  return d.toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric' });
}

/**
 * Counter-sale receipt — sent the moment a POS payment is approved. This is
 * the customer's tax invoice for an over-the-counter sale, so it carries the
 * receipt number, the GST split and the ABN when the business has one.
 *
 * Transactional (it acknowledges money the customer just handed over), so it
 * deliberately has no unsubscribe link — see the Spam Act 2003 carve-out for
 * transactional messages.
 *
 * @param {{
 *   sale: { invoice_number: string, date?: Date|string|null, subtotal: number,
 *           gst_total: number, tip: number, total: number,
 *           payment_method: 'card'|'cash', terminal?: string|null,
 *           customer_name?: string|null },
 *   items: Array<{ name: string, sku?: string|null, qty: number, line_total: number }>,
 *   store: { name: string, email?: string|null, abn?: string|null },
 * }} data
 * @returns {{ subject: string, html: string, text: string }}
 */
export function buildPosReceiptEmail({ sale, items, store }) {
  const storeName = store?.name || 'Your store';
  const firstName = (sale.customer_name || '').trim().split(/\s+/)[0] || 'there';
  const method = METHOD_LABEL[sale.payment_method] || 'Card';
  const grand = Number(sale.total) + Number(sale.tip || 0);
  const subject = `Payment approved — receipt ${sale.invoice_number} from ${storeName}`;
  const when = formatDate(sale.date);

  const itemRows = items
    .map(
      (it) => `
        <tr>
          <td style="padding:10px 0; border-top:1px solid #e8ebef; font-size:13px; color:#0f172a;">
            <div style="font-weight:600;">${escapeHtml(it.name)}</div>
            ${it.sku ? `<div style="font-size:11px; color:#94a3b8; margin-top:2px;">${escapeHtml(it.sku)}</div>` : ''}
          </td>
          <td style="padding:10px 0; border-top:1px solid #e8ebef; text-align:center; font-family:ui-monospace,'SF Mono',Menlo,monospace; font-size:12px; color:#475569;">×${it.qty}</td>
          <td style="padding:10px 0; border-top:1px solid #e8ebef; text-align:right; font-family:ui-monospace,'SF Mono',Menlo,monospace; font-size:12px; color:#0f172a;">${money(it.line_total)}</td>
        </tr>`,
    )
    .join('');

  const totalRow = (label, value, opts = {}) => `
    <tr>
      <td colspan="2" style="padding:6px 0; font-size:13px; color:${opts.strong ? '#0a0a0a' : '#475569'}; ${opts.strong ? 'font-weight:700; border-top:1px solid #e8ebef; padding-top:12px;' : ''}">${escapeHtml(label)}</td>
      <td style="padding:6px 0; text-align:right; font-family:ui-monospace,'SF Mono',Menlo,monospace; font-size:13px; color:${opts.strong ? '#0a0a0a' : '#475569'}; ${opts.strong ? 'font-weight:700; border-top:1px solid #e8ebef; padding-top:12px;' : ''}">${escapeHtml(value)}</td>
    </tr>`;

  const contentHtml = `
    <tr><td style="padding:0 0 24px 0;">
      <div style="font-size:13px; color:#94a3b8; letter-spacing:0.04em; text-transform:uppercase;">${escapeHtml(storeName)}</div>
      <h1 style="margin:8px 0 0 0; font-size:28px; line-height:1.2; font-weight:700; color:#0a0a0a; letter-spacing:-0.02em;">Payment approved — thanks, ${escapeHtml(firstName)}.</h1>
      <p style="margin:8px 0 0 0; font-size:14px; line-height:1.55; color:#475569;">
        ${money(grand)} paid by ${escapeHtml(method.toLowerCase())} on ${escapeHtml(when)}.
      </p>
    </td></tr>

    <tr><td style="background:#ffffff; border:1px solid #e8ebef; border-radius:12px; padding:20px 24px;">
      <div style="font-size:11px; font-family:ui-monospace,'SF Mono',Menlo,monospace; letter-spacing:0.05em; text-transform:uppercase; color:#94a3b8; margin-bottom:8px;">
        Tax invoice ${escapeHtml(sale.invoice_number)}
      </div>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        ${itemRows}
      </table>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:16px;">
        ${totalRow('Subtotal', money(sale.subtotal))}
        ${Number(sale.gst_total) > 0 ? totalRow('GST (included)', money(sale.gst_total)) : ''}
        ${Number(sale.tip) > 0 ? totalRow('Tip', money(sale.tip)) : ''}
        ${totalRow('Total AUD', money(grand), { strong: true })}
      </table>
    </td></tr>

    <tr><td style="padding:20px 0 0 0;">
      <div style="background:#ffffff; border:1px solid #e8ebef; border-radius:12px; padding:20px 24px; font-size:13px; color:#0f172a; line-height:1.7;">
        <div style="font-size:11px; font-family:ui-monospace,'SF Mono',Menlo,monospace; letter-spacing:0.05em; text-transform:uppercase; color:#94a3b8; margin-bottom:8px;">Payment</div>
        Method: ${escapeHtml(method)}<br>
        ${sale.terminal ? `Register: ${escapeHtml(sale.terminal)}<br>` : ''}
        ${store?.abn ? `ABN: ${escapeHtml(store.abn)}<br>` : ''}
        Status: <span style="color:#15803d; font-weight:600;">Approved</span>
      </div>
    </td></tr>`;

  const footerHtml = `Questions about this purchase? Reply to this email${store?.email ? ` or contact ${escapeHtml(store.email)}` : ''}.
    <br><br>
    <span style="color:#94a3b8;">Sent by ${escapeHtml(storeName)} via <a href="${appBaseUrl()}" style="color:#475569; text-decoration:none;">Elvera</a> · You received this receipt because you made a purchase. Transactional emails cannot be unsubscribed.</span>`;

  const html = renderLayout({
    title: subject,
    preheader: `Receipt ${sale.invoice_number} — ${money(grand)} paid by ${method.toLowerCase()} to ${storeName}.`,
    contentHtml,
    footerHtml,
  });

  const text = [
    storeName,
    `Payment approved — thanks, ${firstName}.`,
    '',
    `Tax invoice ${sale.invoice_number} · ${when}`,
    '',
    ...items.map((it) => `  ${it.name}  ×${it.qty}  ${money(it.line_total)}`),
    '',
    `Subtotal:   ${money(sale.subtotal)}`,
    Number(sale.gst_total) > 0 ? `GST (incl): ${money(sale.gst_total)}` : null,
    Number(sale.tip) > 0 ? `Tip:        ${money(sale.tip)}` : null,
    `Total:      ${money(grand)} AUD`,
    '',
    `Paid by ${method.toLowerCase()}${sale.terminal ? ` · ${sale.terminal}` : ''}`,
    store?.abn ? `ABN: ${store.abn}` : null,
    '',
    `Sent by ${storeName} via Elvera.`,
  ]
    .filter((l) => l !== null)
    .join('\n');

  return { subject, html, text };
}

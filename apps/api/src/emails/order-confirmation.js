import { config } from '../lib/config.js';

const appBaseUrl = () => (config.corsAllowlist[0] || 'https://app.elveraone.com').replace(/\/+$/, '');

function money(n, currency = 'AUD') {
  const v = Number(n) || 0;
  return new Intl.NumberFormat('en-AU', { style: 'currency', currency }).format(v);
}

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Order-confirmation email — sent after the Stripe webhook confirms
 * payment. The merchant's store name leads the copy so the customer
 * sees the brand they bought from; Elvera footer keeps the platform
 * disclosure intact (per Spam Act 2003).
 *
 * @param {{
 *   order: { id: string, total: number, subtotal: number, discount_amount: number,
 *            shipping_amount: number, tax_amount: number, currency: string,
 *            contact_name?: string|null, shipping_address: object,
 *            discount_code_snapshot?: object|null },
 *   items: Array<{ product_name: string, product_sku?: string|null,
 *                  qty: number, unit_price: number, line_total: number }>,
 *   store: { name: string, email?: string|null },
 * }} data
 * @returns {{ subject: string, html: string, text: string }}
 */
export function buildOrderConfirmationEmail({ order, items, store }) {
  const storeName = store?.name || 'Your store';
  const firstName = (order.contact_name || '').split(' ')[0] || 'there';
  const orderRef = order.id.slice(-8).toUpperCase();
  const currency = order.currency || 'AUD';
  const subject = `Order confirmed — ${storeName} (#${orderRef})`;
  const address = order.shipping_address || {};

  const itemRows = items
    .map(
      (it) => `
        <tr>
          <td style="padding:10px 0; border-top:1px solid #e8ebef; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:13px; color:#0f172a;">
            <div style="font-weight:600;">${escapeHtml(it.product_name)}</div>
            ${it.product_sku ? `<div style="font-size:11px; color:#94a3b8; margin-top:2px;">${escapeHtml(it.product_sku)}</div>` : ''}
          </td>
          <td style="padding:10px 0; border-top:1px solid #e8ebef; text-align:center; font-family:ui-monospace,'SF Mono',Menlo,monospace; font-size:12px; color:#475569;">×${it.qty}</td>
          <td style="padding:10px 0; border-top:1px solid #e8ebef; text-align:right; font-family:ui-monospace,'SF Mono',Menlo,monospace; font-size:12px; color:#0f172a;">${money(it.line_total, currency)}</td>
        </tr>
      `,
    )
    .join('');

  const discountRow =
    Number(order.discount_amount) > 0
      ? `<tr>
          <td colspan="2" style="padding:6px 0; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:13px; color:#475569;">Discount${order.discount_code_snapshot?.code ? ` (<span style="font-family:ui-monospace,'SF Mono',Menlo,monospace;">${escapeHtml(order.discount_code_snapshot.code)}</span>)` : ''}</td>
          <td style="padding:6px 0; text-align:right; font-family:ui-monospace,'SF Mono',Menlo,monospace; font-size:13px; color:#15803d;">−${money(order.discount_amount, currency)}</td>
         </tr>`
      : '';

  const taxRow =
    Number(order.tax_amount) > 0
      ? `<tr>
          <td colspan="2" style="padding:6px 0; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:13px; color:#475569;">GST (included)</td>
          <td style="padding:6px 0; text-align:right; font-family:ui-monospace,'SF Mono',Menlo,monospace; font-size:13px; color:#475569;">${money(order.tax_amount, currency)}</td>
         </tr>`
      : '';

  const html = `<!DOCTYPE html>
<html lang="en" dir="ltr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0; padding:0; background-color:#fafaf8; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;">
  <div style="display:none; max-height:0; overflow:hidden;">Order #${orderRef} confirmed — ${money(order.total, currency)} paid to ${escapeHtml(storeName)}.</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
    <tr><td align="center" style="padding:48px 24px 64px;">
      <table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="width:100%; max-width:560px;">

        <tr><td style="padding:0 0 24px 0;">
          <div style="font-size:13px; color:#94a3b8; letter-spacing:0.04em; text-transform:uppercase;">${escapeHtml(storeName)}</div>
          <h1 style="margin:8px 0 0 0; font-size:28px; line-height:1.2; font-weight:700; color:#0a0a0a; letter-spacing:-0.02em;">Thanks, ${escapeHtml(firstName)} — your order's confirmed.</h1>
          <p style="margin:8px 0 0 0; font-size:14px; line-height:1.55; color:#475569;">Order <span style="font-family:ui-monospace,'SF Mono',Menlo,monospace; color:#0f172a;">#${orderRef}</span> · ${money(order.total, currency)}</p>
        </td></tr>

        <tr><td style="background:#ffffff; border:1px solid #e8ebef; border-radius:12px; padding:20px 24px;">
          <div style="font-size:11px; font-family:ui-monospace,'SF Mono',Menlo,monospace; letter-spacing:0.05em; text-transform:uppercase; color:#94a3b8; margin-bottom:8px;">Items</div>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
            ${itemRows}
          </table>

          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:16px;">
            <tr>
              <td colspan="2" style="padding:6px 0; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:13px; color:#475569;">Subtotal</td>
              <td style="padding:6px 0; text-align:right; font-family:ui-monospace,'SF Mono',Menlo,monospace; font-size:13px; color:#475569;">${money(order.subtotal, currency)}</td>
            </tr>
            ${discountRow}
            <tr>
              <td colspan="2" style="padding:6px 0; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:13px; color:#475569;">Shipping</td>
              <td style="padding:6px 0; text-align:right; font-family:ui-monospace,'SF Mono',Menlo,monospace; font-size:13px; color:#475569;">${money(order.shipping_amount, currency)}</td>
            </tr>
            ${taxRow}
            <tr>
              <td colspan="2" style="padding:12px 0 0 0; border-top:1px solid #e8ebef; font-weight:700; color:#0a0a0a; font-size:14px;">Total ${currency}</td>
              <td style="padding:12px 0 0 0; border-top:1px solid #e8ebef; text-align:right; font-family:ui-monospace,'SF Mono',Menlo,monospace; font-weight:700; color:#0a0a0a; font-size:14px;">${money(order.total, currency)}</td>
            </tr>
          </table>
        </td></tr>

        <tr><td style="padding:20px 0 0 0;">
          <div style="background:#ffffff; border:1px solid #e8ebef; border-radius:12px; padding:20px 24px;">
            <div style="font-size:11px; font-family:ui-monospace,'SF Mono',Menlo,monospace; letter-spacing:0.05em; text-transform:uppercase; color:#94a3b8; margin-bottom:8px;">Shipping to</div>
            <div style="font-size:13px; color:#0f172a; line-height:1.55;">
              ${order.contact_name ? `${escapeHtml(order.contact_name)}<br>` : ''}
              ${escapeHtml(address.line1 || '')}${address.line2 ? `<br>${escapeHtml(address.line2)}` : ''}<br>
              ${escapeHtml(address.city || '')} ${address.state ? `${escapeHtml(address.state)} ` : ''}${escapeHtml(address.postcode || '')}<br>
              ${escapeHtml(address.country || '')}
            </div>
          </div>
        </td></tr>

        <tr><td style="padding:28px 8px 0 8px; color:#94a3b8; font-size:12px; line-height:1.65;">
          Questions? Reply to this email${store?.email ? ` or contact ${escapeHtml(store.email)}` : ''}.
          <br><br>
          <span style="color:#94a3b8;">Sent by ${escapeHtml(storeName)} via <a href="${appBaseUrl()}" style="color:#475569; text-decoration:none;">Elvera</a> · You received this email because you placed an order. Transactional emails cannot be unsubscribed.</span>
        </td></tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;

  const lines = [
    `${storeName}`,
    `Thanks, ${firstName} — your order's confirmed.`,
    ``,
    `Order #${orderRef}`,
    ``,
    ...items.map((it) => `  ${it.product_name}  ×${it.qty}  ${money(it.line_total, currency)}`),
    ``,
    `Subtotal:   ${money(order.subtotal, currency)}`,
    Number(order.discount_amount) > 0 ? `Discount:  -${money(order.discount_amount, currency)}` : null,
    `Shipping:   ${money(order.shipping_amount, currency)}`,
    Number(order.tax_amount) > 0 ? `GST (incl): ${money(order.tax_amount, currency)}` : null,
    `Total:      ${money(order.total, currency)} ${currency}`,
    ``,
    `Shipping to:`,
    order.contact_name ? `  ${order.contact_name}` : null,
    `  ${address.line1 || ''}`,
    address.line2 ? `  ${address.line2}` : null,
    `  ${[address.city, address.state, address.postcode].filter(Boolean).join(' ')}`,
    `  ${address.country || ''}`,
  ]
    .filter((l) => l !== null)
    .join('\n');

  return { subject, html, text: lines };
}

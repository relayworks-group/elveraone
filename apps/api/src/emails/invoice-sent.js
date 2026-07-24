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
 * Invoice transactional email body. The PDF carries the full
 * itemised detail; the email body just needs to set context (which
 * business sent it, what it's for, what's owed, when by) and prompt
 * the reader to open the attachment.
 *
 * @param {{
 *   invoice: { invoice_number: string, total: number, due_date: string|null,
 *              issue_date: string, terms?: string|null, customer_name: string },
 *   workspace: { name: string },
 *   customMessage?: string|null,
 * }} args
 * @returns {{ subject: string, html: string, text: string }}
 */
export function buildInvoiceSentEmail({ invoice, workspace, customMessage, payUrl }) {
  const businessName = workspace?.name || 'Your supplier';
  const firstName = (invoice.customer_name || '').split(' ')[0] || 'there';
  const subject = `Invoice ${invoice.invoice_number} from ${businessName}`;
  const totalStr = money(invoice.total);
  const due = invoice.due_date
    ? new Date(invoice.due_date).toLocaleDateString('en-AU', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : null;
  const issued = invoice.issue_date
    ? new Date(invoice.issue_date).toLocaleDateString('en-AU', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : '';
  const messageBlock = customMessage
    ? `<p style="margin:0 0 16px; color:#475569; line-height:1.55; white-space:pre-wrap;">${escapeHtml(customMessage)}</p>`
    : '';

  const html = `<!doctype html>
<html lang="en">
<body style="margin:0; padding:0; background:#F8FAFC; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F8FAFC; padding:40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px; background:#FFFFFF; border-radius:12px; overflow:hidden;">
          <tr>
            <td style="padding:32px 32px 8px;">
              <p style="margin:0; font-size:11px; letter-spacing:0.18em; text-transform:uppercase; color:#94A3B8;">From ${escapeHtml(businessName)}</p>
              <h1 style="margin:8px 0 4px; font-size:22px; line-height:1.25; color:#0F172A;">Invoice ${escapeHtml(invoice.invoice_number)}</h1>
              <p style="margin:0; color:#64748B; font-size:14px;">Issued ${escapeHtml(issued)}${due ? ` &middot; due ${escapeHtml(due)}` : ''}</p>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 32px;">
              <p style="margin:0 0 16px; color:#0F172A; font-size:15px; line-height:1.55;">Hi ${escapeHtml(firstName)},</p>
              ${messageBlock}
              <p style="margin:0 0 16px; color:#475569; font-size:15px; line-height:1.55;">Please find your invoice attached. The full breakdown is in the PDF; the highlights are below.</p>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F8FAFC; border-radius:8px; padding:16px; margin:0 0 16px;">
                <tr>
                  <td style="font-size:13px; color:#64748B; padding:6px 0;">Amount due</td>
                  <td style="font-size:18px; color:#0F172A; font-weight:700; padding:6px 0; text-align:right;">${escapeHtml(totalStr)}</td>
                </tr>
                ${
                  due
                    ? `<tr>
                  <td style="font-size:13px; color:#64748B; padding:6px 0;">Due date</td>
                  <td style="font-size:14px; color:#0F172A; padding:6px 0; text-align:right;">${escapeHtml(due)}</td>
                </tr>`
                    : ''
                }
                ${
                  invoice.terms
                    ? `<tr>
                  <td style="font-size:13px; color:#64748B; padding:6px 0;">Terms</td>
                  <td style="font-size:14px; color:#0F172A; padding:6px 0; text-align:right;">${escapeHtml(invoice.terms)}</td>
                </tr>`
                    : ''
                }
              </table>
              ${
                payUrl
                  ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px;">
                <tr><td align="center">
                  <a href="${escapeHtml(payUrl)}" style="display:inline-block; background:#0F172A; color:#FFFFFF; text-decoration:none; font-size:15px; font-weight:600; padding:13px 28px; border-radius:8px;">Pay now &middot; ${escapeHtml(totalStr)}</a>
                </td></tr>
              </table>
              <p style="margin:0 0 16px; color:#94A3B8; font-size:12px; text-align:center;">Secure payment by Stripe.</p>`
                  : ''
              }
              <p style="margin:0; color:#94A3B8; font-size:13px; line-height:1.5;">Reply to this email if anything looks off and we'll get back to you.</p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 32px 32px; border-top:1px solid #F1F5F9;">
              <p style="margin:0; color:#94A3B8; font-size:12px;">Sent on behalf of ${escapeHtml(businessName)} via Elvera.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const lines = [
    `Hi ${firstName},`,
    '',
    customMessage ? `${customMessage}\n` : null,
    `Please find invoice ${invoice.invoice_number} attached.`,
    '',
    `Amount due: ${totalStr}`,
    due ? `Due date: ${due}` : null,
    invoice.terms ? `Terms: ${invoice.terms}` : null,
    payUrl ? `\nPay now: ${payUrl}` : null,
    '',
    `Sent on behalf of ${businessName} via Elvera.`,
  ].filter((l) => l !== null);
  const text = lines.join('\n');

  return { subject, html, text };
}

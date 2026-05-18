import { emailFooterHtml, emailFooterText } from './legal.js';

/**
 * Build the Day-0 "workspace ready" email sent immediately after workspace creation.
 * Distinct from the registration-moment welcome email — by this point the user
 * has verified, named their business, and started their trial.
 * @param {{ name: string, businessName: string, loginUrl: string }} data
 * @returns {{ subject: string, html: string, text: string }}
 */
export function buildWorkspaceReadyEmail({ name, businessName, loginUrl }) {
  const subject = `${businessName} is live on Elvera`;
  const preheader = `Your workspace is set up and your 30-day free trial has started.`;
  const year = new Date().getFullYear();

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${subject}</title>
</head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;color:transparent;line-height:0;font-size:0;">${preheader}</div>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background:#f1f5f9;">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="600" style="width:100%;max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 1px 3px rgba(15,23,42,0.06);">
<tr><td style="background:#0f172a;background-image:linear-gradient(135deg,#0f172a,#1e293b);padding:28px 32px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%"><tr>
<td style="font-size:20px;font-weight:700;color:#ffffff;letter-spacing:-0.02em;font-family:'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">Elvera</td>
<td align="right" style="font-size:11px;font-weight:600;color:#94a3b8;letter-spacing:0.1em;text-transform:uppercase;font-family:'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">Workspace ready</td>
</tr></table>
</td></tr>
<tr><td style="padding:40px 32px 8px 32px;">
<h1 style="margin:0 0 16px;font-size:24px;line-height:1.25;font-weight:700;color:#0f172a;">Welcome aboard, ${name}</h1>
<p style="margin:0 0 12px;font-size:15px;line-height:1.65;color:#475569;"><strong style="color:#0f172a;">${businessName}</strong> is all set up and ready to go. Your <strong style="color:#0f172a;">30-day free trial</strong> has started &mdash; no credit card required.</p>
<p style="margin:0 0 8px;font-size:15px;line-height:1.65;color:#475569;">Here are five things worth doing in your first session:</p>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:18px 0 8px;">
<tr><td style="padding:10px 0;border-top:1px solid #e2e8f0;font-size:14px;line-height:1.55;color:#334155;"><strong style="color:#0f172a;">1. Explore your Dashboard</strong> &mdash; see revenue, expenses and inventory at a glance.</td></tr>
<tr><td style="padding:10px 0;border-top:1px solid #e2e8f0;font-size:14px;line-height:1.55;color:#334155;"><strong style="color:#0f172a;">2. Set up your Storefront</strong> &mdash; pick a theme and launch your online store.</td></tr>
<tr><td style="padding:10px 0;border-top:1px solid #e2e8f0;font-size:14px;line-height:1.55;color:#334155;"><strong style="color:#0f172a;">3. Add your first product</strong> &mdash; with images, pricing, GST and stock levels.</td></tr>
<tr><td style="padding:10px 0;border-top:1px solid #e2e8f0;font-size:14px;line-height:1.55;color:#334155;"><strong style="color:#0f172a;">4. Send an invoice</strong> &mdash; create a professional invoice in under a minute.</td></tr>
<tr><td style="padding:10px 0;border-top:1px solid #e2e8f0;border-bottom:1px solid #e2e8f0;font-size:14px;line-height:1.55;color:#334155;"><strong style="color:#0f172a;">5. Connect your bank</strong> &mdash; import and reconcile transactions automatically.</td></tr>
</table>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:26px 0 8px;"><tr>
<td style="background:#0f172a;border-radius:8px;mso-padding-alt:14px 28px;">
<a href="${loginUrl}" style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;font-family:'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">Go to dashboard</a>
</td></tr></table>
</td></tr>
<tr><td style="padding:8px 32px 32px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background:#f0f9ff;border:1px solid #cfe7fb;border-radius:10px;"><tr>
<td style="padding:14px 18px;font-size:13px;line-height:1.6;color:#1e3a5f;">
<strong style="color:#0c4a6e;">Need a hand getting started?</strong> Reply to this email or write to <a href="mailto:help@elveraone.com" style="color:#0c4a6e;text-decoration:underline;">help@elveraone.com</a> &mdash; a real person on our team will get back to you.
</td></tr></table>
</td></tr>
<tr><td style="padding:22px 32px 28px;border-top:1px solid #e2e8f0;text-align:center;">
${emailFooterHtml({
    year,
    tagline:
      'Built for Australian small business &mdash; eCommerce, invoicing, accounting, banking, CRM &amp; payroll in one.',
  })}
</td></tr>
</table>
</td></tr></table>
</body></html>`;

  const text = [
    `Welcome aboard, ${name}`,
    '',
    `${businessName} is set up and your 30-day free trial has started. No credit card required.`,
    '',
    'Five things worth doing in your first session:',
    '1. Explore your Dashboard',
    '2. Set up your Storefront',
    '3. Add your first product',
    '4. Send an invoice',
    '5. Connect your bank',
    '',
    `Go to your dashboard: ${loginUrl}`,
    '',
    'Need a hand? Reply to this email or write to help@elveraone.com.',
    '',
    emailFooterText({
      year,
      tagline:
        'Built for Australian small business — eCommerce, invoicing, accounting, banking, CRM & payroll in one.',
    }),
  ].join('\n');

  return { subject, html, text };
}

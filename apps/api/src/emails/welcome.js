import { emailFooterHtml, emailFooterText } from './legal.js';

/**
 * Build the registration-moment welcome email.
 * Sent immediately after `POST /auth/register` alongside the verification email.
 * The user exists but is unverified, has no workspace, no business name, no trial.
 * The verification email carries the CTA — this is a no-button companion that
 * sets expectations and positions the product.
 * @param {{ name: string }} data
 * @returns {{ subject: string, html: string, text: string }}
 */
export function buildWelcomeEmail({ name }) {
  const subject = `Welcome to Elvera, ${name}`;
  const preheader = `Thanks for signing up — a verification link is on its way.`;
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
<td align="right" style="font-size:11px;font-weight:600;color:#94a3b8;letter-spacing:0.1em;text-transform:uppercase;font-family:'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">Welcome</td>
</tr></table>
</td></tr>
<tr><td style="padding:40px 32px 8px 32px;">
<h1 style="margin:0 0 16px;font-size:24px;line-height:1.25;font-weight:700;color:#0f172a;">Glad you&rsquo;re here, ${name}</h1>
<p style="margin:0 0 12px;font-size:15px;line-height:1.65;color:#475569;">Welcome to Elvera &mdash; the all-in-one platform for running an Australian small business. eCommerce, invoicing, accounting, banking, CRM and payroll, in one place.</p>
<p style="margin:0 0 8px;font-size:15px;line-height:1.65;color:#475569;">Here&rsquo;s what happens next:</p>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:18px 0 8px;">
<tr>
<td valign="top" width="40" style="padding:12px 0 12px 0;border-top:1px solid #e2e8f0;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="width:28px;height:28px;background:#0f172a;border-radius:14px;text-align:center;font-size:13px;font-weight:700;color:#ffffff;font-family:'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;line-height:28px;">1</td></tr></table>
</td>
<td valign="top" style="padding:12px 0 12px 14px;border-top:1px solid #e2e8f0;font-size:14px;line-height:1.55;color:#334155;">
<strong style="color:#0f172a;">Verify your email.</strong><br>
<span style="color:#64748b;">We just sent a confirmation link to your inbox. Click it to activate your account.</span>
</td>
</tr>
<tr>
<td valign="top" width="40" style="padding:12px 0 12px 0;border-top:1px solid #e2e8f0;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="width:28px;height:28px;background:#0f172a;border-radius:14px;text-align:center;font-size:13px;font-weight:700;color:#ffffff;font-family:'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;line-height:28px;">2</td></tr></table>
</td>
<td valign="top" style="padding:12px 0 12px 14px;border-top:1px solid #e2e8f0;font-size:14px;line-height:1.55;color:#334155;">
<strong style="color:#0f172a;">Tell us about your business.</strong><br>
<span style="color:#64748b;">Name, ABN, GST registration and a few preferences. Takes under a minute.</span>
</td>
</tr>
<tr>
<td valign="top" width="40" style="padding:12px 0 12px 0;border-top:1px solid #e2e8f0;border-bottom:1px solid #e2e8f0;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="width:28px;height:28px;background:#0f172a;border-radius:14px;text-align:center;font-size:13px;font-weight:700;color:#ffffff;font-family:'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;line-height:28px;">3</td></tr></table>
</td>
<td valign="top" style="padding:12px 0 12px 14px;border-top:1px solid #e2e8f0;border-bottom:1px solid #e2e8f0;font-size:14px;line-height:1.55;color:#334155;">
<strong style="color:#0f172a;">Start running it.</strong><br>
<span style="color:#64748b;">Your dashboard, storefront and tools are ready as soon as setup is done.</span>
</td>
</tr>
</table>
<p style="margin:18px 0 0;font-size:14px;line-height:1.65;color:#475569;">Your 30-day free trial begins the moment your workspace is created &mdash; no credit card required.</p>
</td></tr>
<tr><td style="padding:24px 32px 32px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;"><tr>
<td style="padding:14px 18px;font-size:13px;line-height:1.6;color:#64748b;">
<strong style="color:#334155;">Didn&rsquo;t get the verification email?</strong> Check your spam folder, or email <a href="mailto:help@elveraone.com" style="color:#475569;text-decoration:underline;">help@elveraone.com</a> and we&rsquo;ll resend it.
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
    `Welcome to Elvera, ${name}`,
    '',
    'Thanks for signing up. Elvera is the all-in-one platform for running an Australian small business.',
    '',
    "Here's what happens next:",
    '  1. Verify your email — we just sent a confirmation link to your inbox.',
    '  2. Tell us about your business — name, ABN, GST and preferences.',
    '  3. Start running it — dashboard, storefront and tools, ready to go.',
    '',
    'Your 30-day free trial begins the moment your workspace is created. No credit card required.',
    '',
    "Didn't get the verification email? Check your spam folder or email help@elveraone.com.",
    '',
    emailFooterText({
      year,
      tagline:
        'Built for Australian small business — eCommerce, invoicing, accounting, banking, CRM & payroll in one.',
    }),
  ].join('\n');

  return { subject, html, text };
}

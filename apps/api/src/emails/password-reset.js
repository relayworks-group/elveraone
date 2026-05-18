import { emailFooterHtml, emailFooterText } from './legal.js';

/**
 * Build the password reset email content.
 * @param {{ name: string, resetUrl: string }} data
 * @returns {{ subject: string, html: string, text: string }}
 */
export function buildPasswordResetEmail({ name, resetUrl }) {
  const subject = 'Reset your Elvera password';
  const preheader = `We received a request to reset your Elvera password. Use the link inside if it was you.`;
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
<td align="right" style="font-size:11px;font-weight:600;color:#94a3b8;letter-spacing:0.1em;text-transform:uppercase;font-family:'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">Password reset</td>
</tr></table>
</td></tr>
<tr><td style="padding:40px 32px 8px 32px;">
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;font-weight:700;color:#0f172a;">Reset your password</h1>
<p style="margin:0 0 12px;font-size:15px;line-height:1.65;color:#475569;">Hi ${name}, we received a request to reset the password for the Elvera account linked to this email.</p>
<p style="margin:0 0 12px;font-size:15px;line-height:1.65;color:#475569;">Click below to choose a new one.</p>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0 20px;"><tr>
<td style="background:#0f172a;border-radius:8px;mso-padding-alt:14px 28px;">
<a href="${resetUrl}" style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;font-family:'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">Reset password</a>
</td></tr></table>
<p style="margin:0 0 6px;font-size:13px;line-height:1.6;color:#64748b;">Or paste this link into your browser:</p>
<p style="margin:0 0 24px;font-size:13px;line-height:1.6;word-break:break-all;">
<a href="${resetUrl}" style="color:#475569;text-decoration:underline;">${resetUrl}</a>
</p>
</td></tr>
<tr><td style="padding:0 32px 32px 32px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background:#fef9f4;border:1px solid #fde4cc;border-radius:10px;"><tr>
<td style="padding:14px 18px;font-size:13px;line-height:1.6;color:#7c4a17;">
<strong style="color:#9a3412;">Security notice.</strong> This link expires in <strong>1 hour</strong> and can only be used once. If you didn&rsquo;t request a password reset you can safely ignore this email &mdash; your password won&rsquo;t change. For your protection, completing a reset will sign you out of every other device.
</td></tr></table>
</td></tr>
<tr><td style="padding:22px 32px 28px;border-top:1px solid #e2e8f0;text-align:center;">
<p style="margin:0 0 6px;font-size:12px;line-height:1.6;color:#94a3b8;">Didn&rsquo;t request this? Email <a href="mailto:help@elveraone.com" style="color:#475569;text-decoration:none;">help@elveraone.com</a></p>
${emailFooterHtml({ year })}
</td></tr>
</table>
</td></tr></table>
</body></html>`;

  const text = [
    `Reset your Elvera password`,
    '',
    `Hi ${name}, we received a request to reset your password. Use the link below to choose a new one:`,
    resetUrl,
    '',
    "This link expires in 1 hour and can only be used once. If you didn't request this, ignore this email.",
    'Completing a reset will sign you out of every other device.',
    '',
    'Email help@elveraone.com if you have any concerns.',
    '',
    emailFooterText({ year }),
  ].join('\n');

  return { subject, html, text };
}

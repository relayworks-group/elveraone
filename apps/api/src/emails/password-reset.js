import { emailFooterHtml, emailFooterText } from './legal.js';
import { config } from '../lib/config.js';

const appBaseUrl = () => (config.corsAllowlist[0] || 'https://app.elveraone.com').replace(/\/+$/, '');

/**
 * @param {{ name: string, resetUrl: string, email?: string }} data
 * @returns {{ subject: string, html: string, text: string }}
 */
export function buildPasswordResetEmail({ name, resetUrl, email }) {
  const subject = 'Reset your Elvera password';
  const firstName = (name || 'there').split(' ')[0];
  const displayUrl = resetUrl.replace(/^https?:\/\//, '');
  const accountRef = email
    ? `the Elvera account at <strong style="color:#0a0a0a; font-weight:600;">${email}</strong>`
    : 'your Elvera account';

  const html = `<!DOCTYPE html>
<html lang="en" dir="ltr" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="x-apple-disable-message-reformatting">
  <title>Reset your Elvera password</title>
  <style>
    body { margin:0; padding:0; width:100% !important; -webkit-font-smoothing:antialiased; }
    table, td { mso-table-lspace:0pt; mso-table-rspace:0pt; border-collapse:collapse; }
    img { border:0; outline:none; -ms-interpolation-mode:bicubic; }
    a[x-apple-data-detectors] { color:inherit !important; text-decoration:none !important; }
    @media only screen and (max-width:600px) {
      .container { width:100% !important; padding-left:24px !important; padding-right:24px !important; }
      .body-pad { padding-left:0 !important; padding-right:0 !important; }
      .h1 { font-size:26px !important; }
      .btn a { padding-left:24px !important; padding-right:24px !important; }
    }
  </style>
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
<body style="margin:0; padding:0; background-color:#fafaf8; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;">

  <div style="display:none; max-height:0; overflow:hidden; mso-hide:all; font-size:1px; color:#fafaf8; line-height:1px;">
    Tap the button below to choose a new password. The link expires in 30 minutes.&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
  </div>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#fafaf8;">
    <tr>
      <td align="center" style="padding:56px 24px 80px;" class="body-pad">
        <table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" class="container" style="width:100%; max-width:560px;">

          <tr>
            <td align="left" style="padding:0 0 48px 0;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td style="padding-right:10px; vertical-align:middle; line-height:0;">
                    <img src="${appBaseUrl()}/elvera-logo.png" alt="" width="28" height="28" style="display:block; border-radius:6px; border:0;">
                  </td>
                  <td style="vertical-align:middle; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:16px; font-weight:600; color:#0a0a0a; letter-spacing:-0.015em; line-height:1;">
                    Elvera
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding:0 0 16px 0;">
              <h1 class="h1" style="margin:0; padding:0; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:32px; line-height:1.15; font-weight:700; color:#0a0a0a; letter-spacing:-0.025em;">
                Reset your password
              </h1>
            </td>
          </tr>

          <tr>
            <td style="padding:0 0 32px 0;">
              <p style="margin:0; padding:0; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:16px; line-height:1.6; color:#475569;">
                Hi ${firstName} — someone asked to reset the password for ${accountRef}. If that was you, tap below to choose a new one.
              </p>
            </td>
          </tr>

          <tr>
            <td style="padding:0 0 24px 0;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" class="btn">
                <tr>
                  <td style="border-radius:10px; background-color:#0a0a0a;">
                    <a href="${resetUrl}" target="_blank"
                       style="display:inline-block; padding:14px 32px; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:15px; font-weight:600; color:#ffffff; text-decoration:none; border-radius:10px; letter-spacing:-0.005em;">
                      Choose a new password →
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding:0 0 40px 0;">
              <p style="margin:0 0 6px 0; padding:0; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:13px; line-height:1.55; color:#94a3b8;">
                Or paste this link into your browser:
              </p>
              <a href="${resetUrl}"
                 style="word-break:break-all; font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace; font-size:12px; line-height:1.55; color:#475569; text-decoration:underline;">
                ${displayUrl}
              </a>
            </td>
          </tr>

          <tr>
            <td style="padding:0 0 24px 0; line-height:0; font-size:0;">
              <div style="height:1px; background-color:#e8ebef; line-height:1px; font-size:1px;">&nbsp;</div>
            </td>
          </tr>

          <tr>
            <td style="padding:0 0 8px 0;">
              <p style="margin:0; padding:0; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:13px; line-height:1.65; color:#64748b;">
                This link expires in <strong style="color:#0a0a0a; font-weight:600;">30 minutes</strong>. Didn't ask to reset your password? Ignore this email — your current password still works.
              </p>
            </td>
          </tr>

        </table>

        <table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" class="container" style="width:100%; max-width:560px; padding-top:64px;">
          <tr>
            <td style="padding:0 0 6px 0; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:11px; line-height:1.65; color:#94a3b8;">
              LDMA GROUP PTY LIMITED trading as ElveraOne | ABN 22 653 714 884
            </td>
          </tr>
          <tr>
            <td style="font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:11px; line-height:1.65; color:#94a3b8;">
              <a href="https://elveraone.com" style="color:#94a3b8; text-decoration:none;">elveraone.com</a>
              &nbsp;·&nbsp;
              <a href="https://help.elveraone.com" style="color:#94a3b8; text-decoration:none;">Help centre</a>
              &nbsp;·&nbsp;
              <a href="https://elveraone.com/legal/privacy" style="color:#94a3b8; text-decoration:none;">Privacy</a>
              &nbsp;·&nbsp;
              <a href="https://elveraone.com/legal/terms" style="color:#94a3b8; text-decoration:none;">Terms</a>
            </td>
          </tr>
        </table>

      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    `Reset your password`,
    '',
    `Hi ${firstName} — someone asked to reset your Elvera password${email ? ` for ${email}` : ''}.`,
    '',
    resetUrl,
    '',
    'Email help@elveraone.com if you have any concerns.',
    '',
    emailFooterText({ year }),
    "This link expires in 30 minutes. Didn't ask for this? Ignore the email — your current password still works.",
  ].join('\n');

  return { subject, html, text };
}

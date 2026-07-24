import { emailFooterText } from './legal.js';
import { config } from '../lib/config.js';

const appBaseUrl = () => (config.corsAllowlist[0] || 'https://app.elveraone.com').replace(/\/+$/, '');

/**
 * @param {{ name: string, resetUrl: string, email?: string }} data
 * @returns {{ subject: string, html: string, text: string }}
 */
export function buildPasswordResetEmail({ name, resetUrl, email }) {
  const year = new Date().getFullYear();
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

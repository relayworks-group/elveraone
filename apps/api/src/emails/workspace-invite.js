import { emailFooterText } from './legal.js';
import { config } from '../lib/config.js';

const appBaseUrl = () => (config.corsAllowlist[0] || 'https://app.elveraone.com').replace(/\/+$/, '');

const ROLE_LABELS = {
  owner: 'Owner — full access to everything',
  admin: 'Admin — full read/write, including team & billing',
  member: 'Member — full read/write, billing locked',
  viewer: 'Viewer — read-only access',
};

/**
 * Mirrors `emails/15-team-invite.html` verbatim.
 *
 * @param {{ inviterName: string, inviterEmail?: string, workspaceName: string, role: string, acceptUrl: string }} data
 * @returns {{ subject: string, html: string, text: string }}
 */
export function buildWorkspaceInviteEmail({ inviterName, inviterEmail, workspaceName, role, acceptUrl }) {
  const year = new Date().getFullYear();
  const inviterFirst = (inviterName || 'A teammate').split(' ')[0];
  const subject = `${inviterFirst} invited you to ${workspaceName} on Elvera`;
  const roleLabel = ROLE_LABELS[role] || role;
  const invitedBy = inviterEmail ? `${inviterName} · ${inviterEmail}` : inviterName;

  const html = `<!DOCTYPE html>
<html lang="en" dir="ltr" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="x-apple-disable-message-reformatting">
  <title>${inviterFirst} invited you to ${workspaceName} on Elvera</title>
  <style>
    body { margin:0; padding:0; width:100% !important; }
    table, td { mso-table-lspace:0pt; mso-table-rspace:0pt; border-collapse:collapse; }
    img { border:0; outline:none; -ms-interpolation-mode:bicubic; }
    a[x-apple-data-detectors] { color:inherit !important; text-decoration:none !important; }
    @media only screen and (max-width:620px) {
      .container { width:100% !important; padding-left:16px !important; padding-right:16px !important; }
      .card { padding:0 !important; }
    }
  </style>
</head>
<body class="body-bg" style="margin:0; padding:0; background-color:#fafaf8; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;">
  <div style="display:none; max-height:0; overflow:hidden; mso-hide:all; font-size:1px; color:#fafaf8; line-height:1px;">You've been invited to join ${workspaceName} as a ${role}.&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="body-bg" style="background-color:#fafaf8;">
    <tr>
      <td align="center" style="padding:56px 24px 80px;">
        <table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" class="container" style="width:100%; max-width:560px;">

  <tr>
    <td style="padding: 0 0 20px 0;" align="left">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="vertical-align:middle;">
        <tr>
          <td style="padding-right:10px; vertical-align:middle;">
            <img src="${appBaseUrl()}/elvera-logo.png" alt="" width="32" height="32" style="display:block; border-radius:7px; border:0;">
          </td>
          <td style="vertical-align:middle; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:17px; font-weight:700; color:#0f172a; letter-spacing:-0.02em; line-height:1;">Elvera</td>
        </tr>
      </table>
    </td>
  </tr>

  <tr>
    <td class="card" style="padding:0;">

    <h1 class="text-primary" style="margin:0 0 12px 0; padding:0; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:32px; line-height:1.15; font-weight:700; color:#0a0a0a; letter-spacing:-0.025em;">${inviterFirst} invited you to join ${workspaceName}.</h1>
    <p class="text-secondary" style="margin:0 0 24px 0; padding:0; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:15px; line-height:1.6; color:#475569;">You've been invited to ${inviterFirst}'s workspace on Elvera as a <strong style="color:#0f172a">${role}</strong>. Accept the invite and set up your account in two clicks.</p>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 0 0 20px 0; background-color:#f8fafc; border:1px solid #e8ebef; border-radius:10px;">
    <tbody>

        <tr>
          <td class="data-row" style=" padding:12px 16px; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:12px; color:#94a3b8; font-weight:600; letter-spacing:0.04em; text-transform:uppercase; width:40%;">Workspace</td>
          <td class="data-row" align="right" style=" padding:12px 16px; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:13px; color:#0f172a; font-weight:600;">${workspaceName}</td>
        </tr>
        <tr>
          <td class="data-row" style="border-top:1px solid #e8ebef; padding:12px 16px; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:12px; color:#94a3b8; font-weight:600; letter-spacing:0.04em; text-transform:uppercase; width:40%;">Invited by</td>
          <td class="data-row" align="right" style="border-top:1px solid #e8ebef; padding:12px 16px; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:13px; color:#0f172a; font-weight:600;">${invitedBy}</td>
        </tr>
        <tr>
          <td class="data-row" style="border-top:1px solid #e8ebef; padding:12px 16px; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:12px; color:#94a3b8; font-weight:600; letter-spacing:0.04em; text-transform:uppercase; width:40%;">Your role</td>
          <td class="data-row" align="right" style="border-top:1px solid #e8ebef; padding:12px 16px; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:13px; color:#0f172a; font-weight:600;">${roleLabel}</td>
        </tr>
    </tbody>
  </table>

  <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 4px 0;">
    <tr>
      <td align="center" class="btn-dark" style="border-radius:10px; background-color:#0a0a0a;">
        <a href="${acceptUrl}" target="_blank"
           style="display:inline-block; padding:14px 28px; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:14px; font-weight:600; color:#ffffff; text-decoration:none; border-radius:10px; letter-spacing:-0.01em;">
          Accept invite
        </a>
      </td>
    </tr>
  </table>
    <p class="text-muted" style="margin:20px 0 24px 0; padding:0; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:12px; line-height:1.55; color:#94a3b8;">This invite expires in <strong style="color:#475569">7 days</strong>. If you don't recognise this workspace, you can safely ignore it.</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px 0;"><tr><td class="divider" style="border-top:1px solid #e8ebef; line-height:0; font-size:0;">&nbsp;</td></tr></table>
    <p class="text-secondary" style="margin:0 0 16px 0; padding:0; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:14px; line-height:1.65; color:#475569;"><strong style="color:#0f172a">New to Elvera?</strong> It's the all-in-one operating system for small business — accounting, POS, inventory, payroll, banking and a storefront in one workspace. <a href="https://elvera.co" style="color:#475569; text-decoration:underline; font-weight:600;">See how it works →</a></p>

    </td>
  </tr>

  <tr>
    <td style="padding: 28px 8px 8px 8px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td style="padding:0 0 14px 0;">
            <a href="https://elveraone.com" style="font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:12px; color:#475569; text-decoration:none; font-weight:600;">Elvera</a>
            <span class="text-muted" style="font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:12px; color:#94a3b8; padding:0 6px;">·</span>
            <a href="https://help.elveraone.com" style="font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:12px; color:#475569; text-decoration:none;">Help center</a>
            <span class="text-muted" style="font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:12px; color:#94a3b8; padding:0 6px;">·</span>
            <a href="https://elveraone.com/legal/privacy" style="font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:12px; color:#475569; text-decoration:none;">Privacy</a>
            <span class="text-muted" style="font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:12px; color:#94a3b8; padding:0 6px;">·</span>
            <a href="https://elveraone.com/legal/terms" style="font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:12px; color:#475569; text-decoration:none;">Terms</a>
          </td>
        </tr>
        <tr>
          <td class="footer-text" style="font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:11px; line-height:1.65; color:#94a3b8;">
            LDMA GROUP PTY LIMITED trading as ElveraOne | ABN 22 653 714 884
          </td>
        </tr>

        <tr>
          <td class="footer-text" style="font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:11px; line-height:1.65; color:#94a3b8; padding-top:8px;">
            You received this email because you have an Elvera workspace. Account &amp; transactional emails cannot be unsubscribed.
          </td>
        </tr>
      </table>
    </td>
  </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    `${inviterFirst} invited you to join ${workspaceName} on Elvera`,
    '',
    `You've been invited as a ${role}.`,
    '',
    `Accept: ${acceptUrl}`,
    '',
    'Questions? help@elveraone.com',
    '',
    emailFooterText({ year }),
    'This invite expires in 7 days.',
  ].join('\n');

  return { subject, html, text };
}

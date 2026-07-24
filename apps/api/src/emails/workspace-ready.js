import { emailFooterText } from './legal.js';
import { config } from '../lib/config.js';

const appBaseUrl = () => (config.corsAllowlist[0] || 'https://app.elveraone.com').replace(/\/+$/, '');

/**
 * Day-0 welcome email — sent after onboarding completes and the workspace
 * is live. Mirrors `emails/02-welcome.html` verbatim.
 *
 * @param {{ name: string, businessName: string, loginUrl: string }} data
 * @returns {{ subject: string, html: string, text: string }}
 */
export function buildWorkspaceReadyEmail({ name, businessName, loginUrl }) {
  const year = new Date().getFullYear();
  const firstName = (name || 'there').split(' ')[0];
  const subject = `Welcome to Elvera, ${firstName}`;

  const html = `<!DOCTYPE html>
<html lang="en" dir="ltr" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="x-apple-disable-message-reformatting">
  <title>Welcome to Elvera, ${firstName}</title>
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
  <div style="display:none; max-height:0; overflow:hidden; mso-hide:all; font-size:1px; color:#fafaf8; line-height:1px;">You're in. Here's how to get the most out of your first 30 days.&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</div>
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

    <h1 class="text-primary" style="margin:0 0 12px 0; padding:0; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:32px; line-height:1.15; font-weight:700; color:#0a0a0a; letter-spacing:-0.025em;">You're in, ${firstName}. Let's get ${businessName} set up.</h1>
    <p class="text-secondary" style="margin:0 0 24px 0; padding:0; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:15px; line-height:1.6; color:#475569;">Most teams have their books, products and storefront live within an hour. Here's the shortest path — three things that unlock the rest.</p>

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 14px 0;">
          <tr>
            <td valign="top" style="width:44px; padding:2px 0 0 0;">
              <div class="panel-bg" style="width:34px; height:34px; border-radius:8px; background-color:#f8fafc; border:1px solid #e8ebef; font-family:ui-monospace,'SF Mono',Menlo,monospace; font-size:12px; font-weight:700; color:#0f172a; text-align:center; line-height:34px;">01</div>
            </td>
            <td valign="top">
              <div class="text-primary" style="font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:14px; font-weight:700; color:#0f172a;">Connect your bank</div>
              <div class="text-secondary" style="font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:13px; line-height:1.55; color:#475569; margin-top:2px;">We pull and categorise transactions automatically. 47 AU banks supported.</div>
            </td>
          </tr>
        </table>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 14px 0;">
          <tr>
            <td valign="top" style="width:44px; padding:2px 0 0 0;">
              <div class="panel-bg" style="width:34px; height:34px; border-radius:8px; background-color:#f8fafc; border:1px solid #e8ebef; font-family:ui-monospace,'SF Mono',Menlo,monospace; font-size:12px; font-weight:700; color:#0f172a; text-align:center; line-height:34px;">02</div>
            </td>
            <td valign="top">
              <div class="text-primary" style="font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:14px; font-weight:700; color:#0f172a;">Import customers &amp; products</div>
              <div class="text-secondary" style="font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:13px; line-height:1.55; color:#475569; margin-top:2px;">Bring a CSV from Xero, MYOB or QuickBooks. Or paste a sample — we'll figure it out.</div>
            </td>
          </tr>
        </table>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 14px 0;">
          <tr>
            <td valign="top" style="width:44px; padding:2px 0 0 0;">
              <div class="panel-bg" style="width:34px; height:34px; border-radius:8px; background-color:#f8fafc; border:1px solid #e8ebef; font-family:ui-monospace,'SF Mono',Menlo,monospace; font-size:12px; font-weight:700; color:#0f172a; text-align:center; line-height:34px;">03</div>
            </td>
            <td valign="top">
              <div class="text-primary" style="font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:14px; font-weight:700; color:#0f172a;">Send your first invoice</div>
              <div class="text-secondary" style="font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:13px; line-height:1.55; color:#475569; margin-top:2px;">Or ring your first sale on POS. The dashboard will start filling in immediately.</div>
            </td>
          </tr>
        </table>
    <div style="margin-top:10px;">

  <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 4px 0;">
    <tr>
      <td align="center" class="btn-dark" style="border-radius:10px; background-color:#0a0a0a;">
        <a href="${loginUrl}" target="_blank"
           style="display:inline-block; padding:14px 28px; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:14px; font-weight:600; color:#ffffff; text-decoration:none; border-radius:10px; letter-spacing:-0.01em;">
          Open your workspace
        </a>
      </td>
    </tr>
  </table>
      <a href="https://elveraone.com/onboarding-call" target="_blank" class="text-secondary" style="display:inline-block; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:13px; font-weight:600; color:#475569; text-decoration:underline; margin: 6px 0 0 16px;">Book a 20-min setup call</a>
    </div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:32px 0 24px;"><tr><td class="divider" style="border-top:1px solid #e8ebef; line-height:0; font-size:0;">&nbsp;</td></tr></table>
    <p class="text-secondary" style="margin:0 0 16px 0; padding:0; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:14px; line-height:1.65; color:#475569;">A few things you might not know we do: <strong style="color:#0f172a">free concierge migration</strong> from your old tool, <strong style="color:#0f172a">live chat in-app</strong> (avg. response 2m 18s), and the entire stack scales from solo to multi-location without changing plans.</p>
    <p class="text-muted" style="margin:0; padding:0; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:12px; line-height:1.55; color:#94a3b8;">Reply to this email anytime — it goes straight to the team that built Elvera, not a queue.</p>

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
    `You're in, ${firstName}. Let's get ${businessName} set up.`,
    '',
    'Three things that unlock the rest:',
    '  01. Connect your bank — automatic categorisation, 47 AU banks supported.',
    '  02. Import customers & products — CSV from Xero, MYOB or QuickBooks.',
    '  03. Send your first invoice (or ring a POS sale).',
    '',
    `Open your workspace: ${loginUrl}`,
    '',
    'Need a hand? Reply to this email or write to help@elveraone.com.',
    '',
    emailFooterText({
      year,
      tagline:
        'Built for Australian small business — eCommerce, invoicing, accounting, banking, CRM & payroll in one.',
    }),
    'Reply to this email anytime — it goes straight to the team that built Elvera.',
  ].join('\n');

  return { subject, html, text };
}

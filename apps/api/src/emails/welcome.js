import { emailFooterHtml, emailFooterText } from './legal.js';
import { config } from '../lib/config.js';

const appBaseUrl = () => (config.corsAllowlist[0] || 'https://app.elveraone.com').replace(/\/+$/, '');

/**
 * Registration-moment welcome — sent right after `POST /auth/register`
 * alongside the verification email. The user has no workspace yet, so this
 * uses the same visual scaffold as the post-workspace welcome but with
 * placeholder-free copy. No CTA: the verification email carries it.
 *
 * @param {{ name: string }} data
 * @returns {{ subject: string, html: string, text: string }}
 */
export function buildWelcomeEmail({ name }) {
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
<body class="body-bg" style="margin:0; padding:0; background-color:#fafaf8; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;">
  <div style="display:none; max-height:0; overflow:hidden; mso-hide:all; font-size:1px; color:#fafaf8; line-height:1px;">Thanks for signing up — your verification link is on its way to your inbox.&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</div>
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

    <h1 class="text-primary" style="margin:0 0 12px 0; padding:0; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:32px; line-height:1.15; font-weight:700; color:#0a0a0a; letter-spacing:-0.025em;">Glad you're here, ${firstName}.</h1>
    <p class="text-secondary" style="margin:0 0 24px 0; padding:0; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:15px; line-height:1.6; color:#475569;">Welcome to Elvera — the all-in-one operating system for Australian small business. eCommerce, invoicing, accounting, banking, CRM and payroll, in one workspace.</p>

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 14px 0;">
          <tr>
            <td valign="top" style="width:44px; padding:2px 0 0 0;">
              <div class="panel-bg" style="width:34px; height:34px; border-radius:8px; background-color:#f8fafc; border:1px solid #e8ebef; font-family:ui-monospace,'SF Mono',Menlo,monospace; font-size:12px; font-weight:700; color:#0f172a; text-align:center; line-height:34px;">01</div>
            </td>
            <td valign="top">
              <div class="text-primary" style="font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:14px; font-weight:700; color:#0f172a;">Verify your email</div>
              <div class="text-secondary" style="font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:13px; line-height:1.55; color:#475569; margin-top:2px;">We just sent a confirmation link to your inbox. Click it to activate your account — it expires in 24 hours.</div>
            </td>
          </tr>
        </table>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 14px 0;">
          <tr>
            <td valign="top" style="width:44px; padding:2px 0 0 0;">
              <div class="panel-bg" style="width:34px; height:34px; border-radius:8px; background-color:#f8fafc; border:1px solid #e8ebef; font-family:ui-monospace,'SF Mono',Menlo,monospace; font-size:12px; font-weight:700; color:#0f172a; text-align:center; line-height:34px;">02</div>
            </td>
            <td valign="top">
              <div class="text-primary" style="font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:14px; font-weight:700; color:#0f172a;">Tell us about your business</div>
              <div class="text-secondary" style="font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:13px; line-height:1.55; color:#475569; margin-top:2px;">Name, ABN, GST and a few preferences. Takes under a minute.</div>
            </td>
          </tr>
        </table>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 14px 0;">
          <tr>
            <td valign="top" style="width:44px; padding:2px 0 0 0;">
              <div class="panel-bg" style="width:34px; height:34px; border-radius:8px; background-color:#f8fafc; border:1px solid #e8ebef; font-family:ui-monospace,'SF Mono',Menlo,monospace; font-size:12px; font-weight:700; color:#0f172a; text-align:center; line-height:34px;">03</div>
            </td>
            <td valign="top">
              <div class="text-primary" style="font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:14px; font-weight:700; color:#0f172a;">Start running it</div>
              <div class="text-secondary" style="font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:13px; line-height:1.55; color:#475569; margin-top:2px;">Your dashboard, storefront and tools are ready as soon as setup is done.</div>
            </td>
          </tr>
        </table>
    <p class="text-secondary" style="margin:8px 0 0 0; padding:0; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:14px; line-height:1.65; color:#475569;">Your <strong style="color:#0f172a">30-day free trial</strong> begins the moment your workspace is created. No credit card required.</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:32px 0 24px;"><tr><td class="divider" style="border-top:1px solid #e8ebef; line-height:0; font-size:0;">&nbsp;</td></tr></table>
    <p class="text-muted" style="margin:0; padding:0; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:12px; line-height:1.55; color:#94a3b8;">Didn't get the verification email? Check your spam folder, or reply to this email and we'll resend it.</p>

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
            <a href="https://elveraon.com/legal/terms" style="font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; font-size:12px; color:#475569; text-decoration:none;">Terms</a>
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
    `Glad you're here, ${firstName}.`,
    '',
    'Welcome to Elvera — the all-in-one operating system for Australian small business.',
    '',
    "Here's what happens next:",
    '  01. Verify your email — we just sent a confirmation link.',
    '  02. Tell us about your business — ABN, GST, preferences.',
    '  03. Start running it — dashboard, storefront and tools, ready.',
    '',
    'Your 30-day free trial begins when your workspace is created. No credit card required.',
    '',
    "Didn't get the verification email? Check your spam folder or email help@elveraone.com.",
    '',
    emailFooterText({
      year,
      tagline:
        'Built for Australian small business — eCommerce, invoicing, accounting, banking, CRM & payroll in one.',
    }),
    "Didn't get the verification email? Check spam or reply to resend.",
  ].join('\n');

  return { subject, html, text };
}

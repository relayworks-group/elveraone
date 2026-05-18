import { emailFooterHtml, emailFooterText } from './legal.js';

/**
 * Build the workspace invitation email.
 * @param {{ inviterName: string, workspaceName: string, role: string, acceptUrl: string }} data
 * @returns {{ subject: string, html: string, text: string }}
 */
export function buildWorkspaceInviteEmail({ inviterName, workspaceName, role, acceptUrl }) {
  const subject = `You've been invited to ${workspaceName} on ElveraOne`;
  const preheader = `${inviterName} invited you to join ${workspaceName} as a ${role}.`;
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
<td align="right" style="font-size:11px;font-weight:600;color:#94a3b8;letter-spacing:0.1em;text-transform:uppercase;font-family:'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">Team invitation</td>
</tr></table>
</td></tr>
<tr><td style="padding:40px 32px 8px 32px;">
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;font-weight:700;color:#0f172a;">You&rsquo;re invited to ${workspaceName}</h1>
<p style="margin:0 0 16px;font-size:15px;line-height:1.65;color:#475569;"><strong style="color:#0f172a;">${inviterName}</strong> has invited you to join <strong style="color:#0f172a;">${workspaceName}</strong> on Elvera as a <strong style="color:#0f172a;">${role}</strong>.</p>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;margin:20px 0 8px;">
<tr>
<td style="padding:14px 18px;font-size:13px;line-height:1.6;color:#475569;border-right:1px solid #e2e8f0;" width="50%">
<span style="display:block;font-size:11px;font-weight:600;color:#94a3b8;letter-spacing:0.08em;text-transform:uppercase;margin-bottom:4px;">Workspace</span>
<strong style="color:#0f172a;font-size:14px;">${workspaceName}</strong>
</td>
<td style="padding:14px 18px;font-size:13px;line-height:1.6;color:#475569;" width="50%">
<span style="display:block;font-size:11px;font-weight:600;color:#94a3b8;letter-spacing:0.08em;text-transform:uppercase;margin-bottom:4px;">Your role</span>
<strong style="color:#0f172a;font-size:14px;text-transform:capitalize;">${role}</strong>
</td>
</tr>
</table>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0 20px;"><tr>
<td style="background:#0f172a;border-radius:8px;mso-padding-alt:14px 28px;">
<a href="${acceptUrl}" style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;font-family:'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">Accept invitation</a>
</td></tr></table>
<p style="margin:0 0 6px;font-size:13px;line-height:1.6;color:#64748b;">Or paste this link into your browser:</p>
<p style="margin:0 0 24px;font-size:13px;line-height:1.6;word-break:break-all;">
<a href="${acceptUrl}" style="color:#475569;text-decoration:underline;">${acceptUrl}</a>
</p>
</td></tr>
<tr><td style="padding:0 32px 32px 32px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;"><tr>
<td style="padding:14px 18px;font-size:13px;line-height:1.6;color:#64748b;">This invitation expires in <strong style="color:#334155;">7 days</strong>. If you don&rsquo;t have an Elvera account yet, you&rsquo;ll be able to create one when you accept. Wasn&rsquo;t expecting this? You can safely ignore it.</td>
</tr></table>
</td></tr>
<tr><td style="padding:22px 32px 28px;border-top:1px solid #e2e8f0;text-align:center;">
<p style="margin:0 0 6px;font-size:12px;line-height:1.6;color:#94a3b8;">Questions? Email <a href="mailto:help@elveraone.com" style="color:#475569;text-decoration:none;">help@elveraone.com</a></p>
${emailFooterHtml({ year })}
</td></tr>
</table>
</td></tr></table>
</body></html>`;

  const text = [
    `You're invited to ${workspaceName} on Elvera`,
    '',
    `${inviterName} has invited you to join ${workspaceName} as a ${role}.`,
    '',
    `Accept your invitation: ${acceptUrl}`,
    '',
    "This invitation expires in 7 days. If you don't have an Elvera account yet, you'll be able to create one when you accept.",
    '',
    'Questions? help@elveraone.com',
    '',
    emailFooterText({ year }),
  ].join('\n');

  return { subject, html, text };
}

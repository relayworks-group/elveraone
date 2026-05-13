/**
 * Build the workspace invitation email.
 * @param {{ inviterName: string, workspaceName: string, role: string, acceptUrl: string }} data
 */
export function buildWorkspaceInviteEmail({ inviterName, workspaceName, role, acceptUrl }) {
  const subject = `You've been invited to ${workspaceName} on ElveraOne`;

  const html = `
    <div style="font-family: system-ui, sans-serif; max-width: 480px; margin: 0 auto;">
      <h2>You're invited!</h2>
      <p>${inviterName} has invited you to join <strong>${workspaceName}</strong> as a <strong>${role}</strong> on ElveraOne.</p>
      <p>
        <a href="${acceptUrl}"
           style="display: inline-block; padding: 12px 24px; background: #0f172a; color: #fff; text-decoration: none; border-radius: 8px;">
          Accept Invitation
        </a>
      </p>
      <p style="color: #666; font-size: 14px;">
        This invitation expires in 7 days. If you don't have an account, you'll be able to create one.
      </p>
    </div>
  `.trim();

  const text = `${inviterName} invited you to ${workspaceName} as ${role}.\n\nAccept: ${acceptUrl}\n\nExpires in 7 days.`;

  return { subject, html, text };
}

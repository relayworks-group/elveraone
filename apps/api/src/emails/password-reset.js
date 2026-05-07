/**
 * Build the password reset email content.
 * @param {{ name: string, resetUrl: string }} data
 */
export function buildPasswordResetEmail({ name, resetUrl }) {
  const subject = 'Reset your Elvera password';

  const html = `
    <div style="font-family: system-ui, sans-serif; max-width: 480px; margin: 0 auto;">
      <h2>Password Reset</h2>
      <p>Hi ${name}, we received a request to reset your password.</p>
      <p>
        <a href="${resetUrl}"
           style="display: inline-block; padding: 12px 24px; background: #2563eb; color: #fff; text-decoration: none; border-radius: 6px;">
          Reset Password
        </a>
      </p>
      <p style="color: #666; font-size: 14px;">
        This link expires in 1 hour. If you didn't request a password reset, you can safely ignore this email.
      </p>
    </div>
  `.trim();

  const text = `Hi ${name},\n\nReset your password: ${resetUrl}\n\nThis link expires in 1 hour. If you didn't request this, ignore this email.`;

  return { subject, html, text };
}

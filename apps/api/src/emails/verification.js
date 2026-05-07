/**
 * Build the email verification email content.
 * @param {{ name: string, verificationUrl: string }} data
 */
export function buildVerificationEmail({ name, verificationUrl }) {
  const subject = 'Verify your Elvera account';

  const html = `
    <div style="font-family: system-ui, sans-serif; max-width: 480px; margin: 0 auto;">
      <h2>Welcome to Elvera, ${name}!</h2>
      <p>Please verify your email address by clicking the link below:</p>
      <p>
        <a href="${verificationUrl}"
           style="display: inline-block; padding: 12px 24px; background: #2563eb; color: #fff; text-decoration: none; border-radius: 6px;">
          Verify Email
        </a>
      </p>
      <p style="color: #666; font-size: 14px;">
        This link expires in 24 hours. If you didn't create an account, you can ignore this email.
      </p>
    </div>
  `.trim();

  const text = `Welcome to Elvera, ${name}!\n\nVerify your email: ${verificationUrl}\n\nThis link expires in 24 hours.`;

  return { subject, html, text };
}

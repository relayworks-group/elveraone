/**
 * Build the Day 0 welcome email sent immediately after workspace creation.
 * @param {{ name: string, businessName: string, loginUrl: string }} data
 */
export function buildWelcomeEmail({ name, businessName, loginUrl }) {
  const subject = "Welcome to Elvera! Let's get your business set up";

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; background: #ffffff;">
      <div style="background: linear-gradient(135deg, #0f172a, #1e293b); padding: 32px; text-align: center;">
        <h1 style="color: #ffffff; font-size: 24px; margin: 0;">Elvera</h1>
      </div>
      <div style="padding: 32px;">
        <h2 style="font-size: 20px; color: #0f172a; margin: 0 0 16px;">Welcome, ${name}!</h2>
        <p style="font-size: 15px; color: #475569; line-height: 1.6; margin: 0 0 16px;">
          <strong>${businessName}</strong> is all set up and ready to go. Your 30-day free trial has started.
        </p>
        <p style="font-size: 15px; color: #475569; line-height: 1.6; margin: 0 0 24px;">
          Here's how to get the most out of Elvera:
        </p>
        <ul style="font-size: 14px; color: #475569; line-height: 1.8; padding-left: 20px; margin: 0 0 24px;">
          <li><strong>Explore your Dashboard</strong> — see your business at a glance</li>
          <li><strong>Set up your Storefront</strong> — launch your online store</li>
          <li><strong>Add your first product</strong> — with images, pricing and stock</li>
          <li><strong>Create an invoice</strong> — send a professional invoice in seconds</li>
          <li><strong>Connect your bank</strong> — import and reconcile transactions</li>
        </ul>
        <div style="text-align: center; margin: 32px 0;">
          <a href="${loginUrl}" style="display: inline-block; padding: 12px 32px; background: #0f172a; color: #ffffff; text-decoration: none; border-radius: 8px; font-size: 15px; font-weight: 600;">
            Go to Dashboard
          </a>
        </div>
        <p style="font-size: 13px; color: #94a3b8; line-height: 1.5; margin: 0;">
          Need help? Just reply to this email — we're here for you.
        </p>
      </div>
      <div style="padding: 24px 32px; border-top: 1px solid #e2e8f0; text-align: center;">
        <p style="font-size: 12px; color: #94a3b8; margin: 0;">&copy; ${new Date().getFullYear()} ElveraOne. All rights reserved.</p>
      </div>
    </div>
  `.trim();

  const text = `Welcome, ${name}!\n\n${businessName} is all set up. Your 30-day free trial has started.\n\nGo to your dashboard: ${loginUrl}\n\nNeed help? Reply to this email.`;

  return { subject, html, text };
}

import sgMail from '@sendgrid/mail';
import { config } from '../../../lib/config.js';

function toSendGridAttachments(attachments) {
  if (!Array.isArray(attachments) || attachments.length === 0) return undefined;
  return attachments.map((a) => ({
    content: Buffer.isBuffer(a.content) ? a.content.toString('base64') : String(a.content || ''),
    filename: a.filename,
    type: a.contentType || 'application/octet-stream',
    disposition: 'attachment',
  }));
}

export function createSendgridAdapter() {
  if (!config.email.apiKey) {
    throw new Error(
      'EMAIL_PROVIDER=sendgrid but EMAIL_API_KEY is not set. ' +
        'Set it in /etc/elvera/<env>.env, or switch EMAIL_PROVIDER (smtp for local dev).',
    );
  }
  sgMail.setApiKey(config.email.apiKey);

  return {
    name: 'sendgrid',
    async send({ to, subject, html, text, attachments, trackClicks, trackOpens }) {
      // Transactional mail with one-time tokens opts out of click tracking
      // (trackClicks:false) so SendGrid doesn't wrap the links. Marketing
      // sends leave the account-level default (undefined → unchanged).
      const tracking_settings = {};
      if (trackClicks === false) tracking_settings.click_tracking = { enable: false, enable_text: false };
      if (trackOpens === false) tracking_settings.open_tracking = { enable: false };

      const sgAttachments = toSendGridAttachments(attachments);
      const [res] = await sgMail.send({
        to,
        from: { email: config.email.fromAddress, name: config.email.fromName },
        subject,
        html,
        text,
        ...(sgAttachments && { attachments: sgAttachments }),
        ...(Object.keys(tracking_settings).length && { tracking_settings }),
        ...(config.email.sandbox && { mail_settings: { sandbox_mode: { enable: true } } }),
      });
      return { messageId: res.headers?.['x-message-id'] || null };
    },
  };
}

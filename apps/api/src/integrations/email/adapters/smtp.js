import nodemailer from 'nodemailer';
import { config } from '../../../lib/config.js';

// SMTP transport — used for local dev (Mailhog) and any self-hosted relay.
export function createSmtpAdapter() {
  const transporter = nodemailer.createTransport({
    host: config.email.smtp.host,
    port: config.email.smtp.port,
    secure: config.email.smtp.secure,
    ...(config.email.smtp.user && {
      auth: { user: config.email.smtp.user, pass: config.email.smtp.pass },
    }),
  });
  const from = `${config.email.fromName} <${config.email.fromAddress}>`;

  return {
    name: 'smtp',
    async send({ to, subject, html, text, attachments }) {
      const nmAttachments =
        Array.isArray(attachments) && attachments.length
          ? attachments.map((a) => ({
              filename: a.filename,
              content: a.content,
              contentType: a.contentType || 'application/octet-stream',
            }))
          : undefined;
      const info = await transporter.sendMail({
        from,
        to,
        subject,
        html,
        text,
        ...(nmAttachments && { attachments: nmAttachments }),
      });
      return { messageId: info.messageId || null };
    },
  };
}

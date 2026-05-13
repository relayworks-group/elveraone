import nodemailer from 'nodemailer';
import { config } from '../../lib/config.js';
import { logger } from '../../lib/logger.js';

/** SMTP transport — Mailhog in dev, real provider in staging/prod. */
const transporter = nodemailer.createTransport({
  host: config.email.smtp.host,
  port: config.email.smtp.port,
  secure: config.email.smtp.secure,
  // No auth needed for Mailhog; add credentials for production SMTP
  ...(config.email.smtp.user && {
    auth: {
      user: config.email.smtp.user,
      pass: config.email.smtp.pass,
    },
  }),
});

/**
 * Send an email via SMTP.
 * In local dev this goes to Mailhog (localhost:1025) — view at http://localhost:8025
 *
 * @param {{ to: string, subject: string, html: string, text?: string }} options
 */
export async function sendEmail({ to, subject, html, text }) {
  const from = `${config.email.fromName} <${config.email.fromAddress}>`;

  try {
    const info = await transporter.sendMail({ from, to, subject, html, text });
    logger.info({ to, subject, messageId: info.messageId }, 'Email sent');
  } catch (err) {
    logger.error({ to, subject, err: err.message }, 'Failed to send email');
    // Don't throw — email failure should not block registration
  }
}

import nodemailer from 'nodemailer';
import sgMail from '@sendgrid/mail';
import { config } from '../../lib/config.js';
import { logger } from '../../lib/logger.js';

// ── Provider selection at module load ──
// EMAIL_PROVIDER=sendgrid → @sendgrid/mail (HTTP API, used in staging/prod)
// EMAIL_PROVIDER=smtp     → nodemailer (used for local dev with Mailhog)
const provider = config.email.provider === 'sendgrid' ? 'sendgrid' : 'smtp';

if (provider === 'sendgrid') {
  if (!config.email.apiKey) {
    throw new Error(
      'EMAIL_PROVIDER=sendgrid but EMAIL_API_KEY is not set. ' +
        'Set it in /etc/elvera/<env>.env on the host, or switch EMAIL_PROVIDER=smtp for local dev.',
    );
  }
  sgMail.setApiKey(config.email.apiKey);
}

const smtpTransporter =
  provider === 'smtp'
    ? nodemailer.createTransport({
        host: config.email.smtp.host,
        port: config.email.smtp.port,
        secure: config.email.smtp.secure,
        ...(config.email.smtp.user && {
          auth: { user: config.email.smtp.user, pass: config.email.smtp.pass },
        }),
      })
    : null;

logger.info({ provider, from: config.email.fromAddress }, 'Email transport initialized');

/**
 * @param {{ to: string, subject: string, html: string, text?: string }} options
 */
async function sendViaSendGrid({ to, subject, html, text }) {
  const msg = {
    to,
    from: { email: config.email.fromAddress, name: config.email.fromName },
    subject,
    html,
    text,
    ...(config.email.sandbox && { mail_settings: { sandbox_mode: { enable: true } } }),
  };
  const [res] = await sgMail.send(msg);
  return { messageId: res.headers?.['x-message-id'] || null };
}

/** @param {{ to: string, subject: string, html: string, text?: string }} options */
async function sendViaSmtp({ to, subject, html, text }) {
  const from = `${config.email.fromName} <${config.email.fromAddress}>`;
  const info = await smtpTransporter.sendMail({ from, to, subject, html, text });
  return { messageId: info.messageId };
}

/**
 * Send an email. Errors are logged loudly and re-thrown — callers that don't
 * want to block on email failure (e.g. registration) should wrap the call in
 * their own try/catch or fire-and-forget with `.catch()`.
 *
 * @param {{ to: string, subject: string, html: string, text?: string }} options
 */
export async function sendEmail(options) {
  const { to, subject } = options;
  try {
    const { messageId } =
      provider === 'sendgrid' ? await sendViaSendGrid(options) : await sendViaSmtp(options);
    logger.info({ to, subject, provider, messageId }, 'Email sent');
  } catch (err) {
    // SendGrid surfaces the actual error body on response.body for 4xx/5xx.
    const sgBody = err.response?.body;
    logger.error({ to, subject, provider, err: err.message, sgBody }, 'Failed to send email');
    throw err;
  }
}

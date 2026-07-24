import nodemailer from 'nodemailer';
import sgMail from '@sendgrid/mail';
import { config } from '../../lib/config.js';
import { logger } from '../../lib/logger.js';

// ── Provider selection at module load ──
// sendgrid → @sendgrid/mail (HTTP API, used in staging/prod)
// smtp     → nodemailer (used for local dev with Mailhog)
// noop     → log only, never send (test runs; no SMTP/SendGrid available)
function selectProvider() {
  if (config.env === 'test') return 'noop';
  if (config.email.provider === 'sendgrid') return 'sendgrid';
  return 'smtp';
}
const provider = selectProvider();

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
 * @param {{ to: string, subject: string, html: string, text?: string, trackClicks?: boolean, trackOpens?: boolean }} options
 */
async function sendViaSendGrid({ to, subject, html, text, trackClicks, trackOpens }) {
  // Auth / transactional emails carry one-time tokens. Routing them through
  // SendGrid's click-tracking redirector adds an attack surface and breaks
  // when the branded-link cert is misprovisioned — callers opt out with
  // `trackClicks: false`. We default to SendGrid's account-level behaviour
  // (undefined → unchanged) so marketing senders aren't surprised later.
  const tracking_settings = {};
  if (trackClicks === false) {
    tracking_settings.click_tracking = { enable: false, enable_text: false };
  }
  if (trackOpens === false) {
    tracking_settings.open_tracking = { enable: false };
  }

  const msg = {
    to,
    from: { email: config.email.fromAddress, name: config.email.fromName },
    subject,
    html,
    text,
    ...(Object.keys(tracking_settings).length && { tracking_settings }),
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

/** No-op transport for the test environment. Returns a fake messageId. */
async function sendViaNoop() {
  return { messageId: `noop:${Date.now()}` };
}

/**
 * Send an email. Errors are logged loudly and re-thrown — callers that don't
 * want to block on email failure (e.g. registration) should wrap the call in
 * their own try/catch or fire-and-forget with `.catch()`.
 *
 * `trackClicks` / `trackOpens` are honoured by the SendGrid adapter only:
 * pass `trackClicks: false` for any email whose links are one-time tokens
 * (verification, password-reset, workspace-invite) so SendGrid doesn't
 * wrap them in a tracking redirector.
 *
 * @param {{ to: string, subject: string, html: string, text?: string, trackClicks?: boolean, trackOpens?: boolean }} options
 */
export async function sendEmail(options) {
  const { to, subject } = options;
  try {
    const send = provider === 'sendgrid' ? sendViaSendGrid : provider === 'noop' ? sendViaNoop : sendViaSmtp;
    const { messageId } = await send(options);
    logger.info({ to, subject, provider, messageId }, 'Email sent');
    // Returned so marketing/campaign senders can persist the provider
    // message id on their per-recipient send rows. Transactional callers
    // simply ignore it.
    return { messageId };
  } catch (err) {
    // SendGrid surfaces the actual error body on response.body for 4xx/5xx.
    const sgBody = err.response?.body;
    logger.error({ to, subject, provider, err: err.message, sgBody }, 'Failed to send email');
    throw err;
  }
}

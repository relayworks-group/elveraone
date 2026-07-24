import { config } from '../../../lib/config.js';

// Postmark's Email API is a single JSON POST, so we call it with fetch
// rather than pulling in the `postmark` SDK.
function toPostmarkAttachments(attachments) {
  if (!Array.isArray(attachments) || attachments.length === 0) return undefined;
  return attachments.map((a) => ({
    Name: a.filename,
    Content: Buffer.isBuffer(a.content) ? a.content.toString('base64') : String(a.content || ''),
    ContentType: a.contentType || 'application/octet-stream',
  }));
}

export function createPostmarkAdapter() {
  const token = config.email.postmark.token;
  if (!token) {
    throw new Error(
      'EMAIL_PROVIDER=postmark but POSTMARK_SERVER_TOKEN is not set. ' +
        'Set it in /etc/elvera/<env>.env, or switch EMAIL_PROVIDER.',
    );
  }

  return {
    name: 'postmark',
    async send({ to, subject, html, text, attachments, trackClicks, trackOpens }) {
      const body = {
        From: `${config.email.fromName} <${config.email.fromAddress}>`,
        To: to,
        Subject: subject,
        HtmlBody: html,
        TextBody: text,
        MessageStream: config.email.postmark.messageStream,
        TrackOpens: trackOpens !== false,
        // Postmark expects an enum, not a boolean.
        TrackLinks: trackClicks === false ? 'None' : 'HtmlAndText',
        ...(toPostmarkAttachments(attachments) && { Attachments: toPostmarkAttachments(attachments) }),
      };

      const res = await fetch('https://api.postmarkapp.com/email', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'X-Postmark-Server-Token': token,
        },
        body: JSON.stringify(body),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok || payload.ErrorCode) {
        const err = new Error(payload.Message || `Postmark responded ${res.status}`);
        err.status = res.status;
        err.postmarkErrorCode = payload.ErrorCode;
        // A 2xx carrying an ErrorCode is a message-level rejection (inactive/
        // invalid recipient, bad content) — permanent, not worth retrying. The
        // HTTP status alone (200) would otherwise read as transient.
        err.permanent = res.ok;
        throw err;
      }
      return { messageId: payload.MessageID || null };
    },
  };
}

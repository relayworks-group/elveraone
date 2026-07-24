import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';
import { config } from '../../../lib/config.js';

// SES "Simple" content can't carry attachments, so when any are present we
// build a raw multipart/mixed MIME message. Campaign sends have none and
// take the Simple path; invoice emails (PDF attached) take the Raw path.
function buildRawMime({ from, to, subject, html, text, attachments }) {
  const boundaryMixed = `mixed_${Math.random().toString(36).slice(2)}`;
  const boundaryAlt = `alt_${Math.random().toString(36).slice(2)}`;
  const lines = [
    `From: ${from}`,
    `To: ${to}`,
    `Subject: ${subject}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${boundaryMixed}"`,
    '',
    `--${boundaryMixed}`,
    `Content-Type: multipart/alternative; boundary="${boundaryAlt}"`,
    '',
    `--${boundaryAlt}`,
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 7bit',
    '',
    text || '',
    '',
    `--${boundaryAlt}`,
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: 7bit',
    '',
    html || '',
    '',
    `--${boundaryAlt}--`,
    '',
  ];
  for (const a of attachments) {
    const content = Buffer.isBuffer(a.content)
      ? a.content.toString('base64')
      : Buffer.from(String(a.content || ''), 'base64').toString('base64');
    lines.push(
      `--${boundaryMixed}`,
      `Content-Type: ${a.contentType || 'application/octet-stream'}; name="${a.filename}"`,
      'Content-Transfer-Encoding: base64',
      `Content-Disposition: attachment; filename="${a.filename}"`,
      '',
      content.replace(/(.{76})/g, '$1\n'),
      '',
    );
  }
  lines.push(`--${boundaryMixed}--`, '');
  return Buffer.from(lines.join('\r\n'), 'utf-8');
}

export function createSesAdapter() {
  const { region, accessKeyId, secretAccessKey } = config.email.ses;
  const client = new SESv2Client({
    region,
    // Explicit creds when provided, otherwise the AWS default chain.
    ...(accessKeyId && secretAccessKey && { credentials: { accessKeyId, secretAccessKey } }),
  });
  const from = `${config.email.fromName} <${config.email.fromAddress}>`;

  return {
    name: 'ses',
    async send({ to, subject, html, text, attachments }) {
      const hasAttachments = Array.isArray(attachments) && attachments.length > 0;
      const command = hasAttachments
        ? new SendEmailCommand({
            FromEmailAddress: from,
            Destination: { ToAddresses: [to] },
            Content: { Raw: { Data: buildRawMime({ from, to, subject, html, text, attachments }) } },
          })
        : new SendEmailCommand({
            FromEmailAddress: from,
            Destination: { ToAddresses: [to] },
            Content: {
              Simple: {
                Subject: { Data: subject, Charset: 'UTF-8' },
                Body: {
                  Html: { Data: html, Charset: 'UTF-8' },
                  ...(text && { Text: { Data: text, Charset: 'UTF-8' } }),
                },
              },
            },
          });
      const res = await client.send(command);
      return { messageId: res.MessageId || null };
    },
  };
}

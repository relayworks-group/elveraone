import { config } from '../lib/config.js';
import { LEGAL_ENTITY_LINE } from './legal.js';

const appBaseUrl = () => (config.corsAllowlist[0] || 'https://app.elveraone.com').replace(/\/+$/, '');

/**
 * Onboarding drip sequence. Each step fires after `delayMs` from workspace
 * creation (BullMQ delayed job) and is cancellable as a group when the user
 * completes onboarding or upgrades. Delays are generous so the drip never
 * feels spammy; tune per lifecycle-marketing policy.
 */
export const ONBOARDING_STEPS = [
  { key: 'day1', delayMs: 24 * 60 * 60 * 1000 },
  { key: 'day3', delayMs: 3 * 24 * 60 * 60 * 1000 },
  { key: 'day7', delayMs: 7 * 24 * 60 * 60 * 1000 },
];

const CONTENT = {
  day1: {
    subject: 'Finish setting up your Elvera store',
    heading: 'Ready when you are',
    body: 'Your workspace is live. Add your business details and your first few products so your storefront is ready to share.',
    cta: 'Open your dashboard',
    path: '/dashboard',
  },
  day3: {
    subject: 'Add your first products',
    heading: 'Let’s get your catalogue going',
    body: 'Stores with products published in their first week convert far better. Add photos, prices and stock — it only takes a few minutes.',
    cta: 'Add a product',
    path: '/products',
  },
  day7: {
    subject: 'Ready to go live?',
    heading: 'Your store is almost there',
    body: 'Publish your storefront, connect payments, and start taking orders. We’re here if you need a hand.',
    cta: 'Review your storefront',
    path: '/storefront',
  },
};

function wrap({ heading, bodyText, ctaLabel, ctaUrl, firstName }) {
  const year = new Date().getFullYear();
  return `<!DOCTYPE html>
<html lang="en" dir="ltr">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${heading}</title></head>
<body style="margin:0;padding:0;background:#fafaf8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#fafaf8;">
    <tr><td align="center" style="padding:48px 24px 72px;">
      <table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:560px;">
        <tr><td style="background:#fff;border:1px solid #e8ebef;border-radius:14px;padding:32px;">
          <h1 style="margin:0 0 12px;font-size:24px;line-height:1.2;font-weight:700;color:#0a0a0a;letter-spacing:-0.02em;">${heading}${firstName ? `, ${firstName}` : ''}</h1>
          <p style="margin:0 0 24px;font-size:15px;line-height:1.65;color:#475569;">${bodyText}</p>
          <a href="${ctaUrl}" style="display:inline-block;background:#0f172a;color:#fff;font-size:14px;font-weight:600;text-decoration:none;padding:12px 22px;border-radius:9px;">${ctaLabel}</a>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:28px 0 16px;"><tr><td style="border-top:1px solid #e8ebef;line-height:0;font-size:0;">&nbsp;</td></tr></table>
          <p style="margin:0;font-size:11px;line-height:1.6;color:#94a3b8;">${LEGAL_ENTITY_LINE}</p>
          <p style="margin:6px 0 0;font-size:11px;color:#cbd5e1;">&copy; ${year} ElveraOne</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

/**
 * Build one onboarding drip email.
 * @param {string} step  one of ONBOARDING_STEPS[].key
 * @param {{ name?: string }} data
 * @returns {{ subject: string, html: string, text: string }}
 */
export function buildOnboardingEmail(step, { name } = {}) {
  const content = CONTENT[step] || CONTENT.day1;
  const firstName = (name || '').split(' ')[0];
  const ctaUrl = `${appBaseUrl()}${content.path}`;
  const html = wrap({
    heading: content.heading,
    bodyText: content.body,
    ctaLabel: content.cta,
    ctaUrl,
    firstName,
  });
  const text = [
    `${content.heading}${firstName ? `, ${firstName}` : ''}`,
    '',
    content.body,
    '',
    `${content.cta}: ${ctaUrl}`,
    '',
    LEGAL_ENTITY_LINE,
  ].join('\n');
  return { subject: content.subject, html, text };
}

import { renderLayout, escapeHtml, appBaseUrl } from './layout.js';

/**
 * Onboarding drip emails (Jira 7.9). Sent on a schedule after a workspace is
 * created (see queues/onboarding.queue.js), each nudging the new trial user
 * toward a setup milestone. Transactional in tone but the worker stops the
 * series the moment the user upgrades, so no unsubscribe footer is required.
 */

const firstNameOf = (name) =>
  String(name || '')
    .trim()
    .split(/\s+/)[0] || 'there';

function button(href, label) {
  return `<tr><td style="padding:24px 8px 8px;">
    <a href="${escapeHtml(href)}" style="display:inline-block; background:#0f172a; color:#fff; text-decoration:none; font-size:14px; font-weight:600; padding:12px 22px; border-radius:8px;">${escapeHtml(label)}</a>
  </td></tr>`;
}

function shell({ heading, lead, bodyHtml, ctaHref, ctaLabel, name }) {
  const content = `
    <tr><td style="padding:8px 8px 0;">
      <p style="margin:0 0 6px; color:#64748b; font-size:14px;">Hi ${escapeHtml(firstNameOf(name))},</p>
      <h1 style="margin:0 0 12px; color:#0f172a; font-size:22px; font-weight:700;">${escapeHtml(heading)}</h1>
      <p style="margin:0 0 16px; color:#475569; font-size:15px; line-height:1.6;">${escapeHtml(lead)}</p>
      ${bodyHtml}
    </td></tr>
    ${button(ctaHref, ctaLabel)}`;
  return renderLayout({ title: heading, preheader: lead, contentHtml: content });
}

const list = (items) =>
  `<ul style="margin:0 0 4px; padding-left:18px; color:#475569; font-size:15px; line-height:1.7;">${items
    .map((i) => `<li>${escapeHtml(i)}</li>`)
    .join('')}</ul>`;

/**
 * @param {'tips'|'explore'|'trial_ending'} step
 * @param {{ name?: string, businessName?: string, trialDaysLeft?: number }} ctx
 * @returns {{ subject: string, html: string, text: string }}
 */
export function buildOnboardingEmail(step, ctx = {}) {
  const base = appBaseUrl();
  const brand = ctx.businessName || 'your store';

  if (step === 'tips') {
    return {
      subject: 'Your first 3 steps in Elvera',
      html: shell({
        name: ctx.name,
        heading: 'Get set up in a few minutes',
        lead: `Here are the three things that get ${brand} selling fastest.`,
        bodyHtml: list([
          'Add your first product',
          'Publish your storefront',
          'Connect Stripe to take payments',
        ]),
        ctaHref: `${base}/get-started`,
        ctaLabel: 'Finish setup',
      }),
      text: `Hi ${firstNameOf(ctx.name)}, get ${brand} selling fastest: 1) Add a product 2) Publish your storefront 3) Connect Stripe. Finish setup: ${base}/get-started`,
    };
  }

  if (step === 'explore') {
    return {
      subject: 'Invoices, POS and more in Elvera',
      html: shell({
        name: ctx.name,
        heading: 'Run the whole business from one place',
        lead: 'Beyond the storefront, Elvera handles your day-to-day admin.',
        bodyHtml: list([
          'Send GST invoices and get paid online',
          'Ring up sales at the counter with POS',
          'See your numbers with built-in reports',
        ]),
        ctaHref: `${base}/`,
        ctaLabel: 'Explore your dashboard',
      }),
      text: `Hi ${firstNameOf(ctx.name)}, Elvera also does invoicing, POS and reporting. Explore: ${base}/`,
    };
  }

  // trial_ending
  const days = Number.isFinite(ctx.trialDaysLeft) ? ctx.trialDaysLeft : null;
  return {
    subject: days != null ? `Your trial ends in ${days} days` : 'Your Elvera trial is ending soon',
    html: shell({
      name: ctx.name,
      heading: 'Keep everything running',
      lead: `Your free trial is wrapping up${days != null ? ` in ${days} days` : ''}. Upgrade to keep your storefront, data and payments live.`,
      bodyHtml: list([
        'Your products, orders and customers stay exactly as they are',
        'No downtime for your storefront',
        'Cancel anytime',
      ]),
      ctaHref: `${base}/settings?tab=billing`,
      ctaLabel: 'Choose a plan',
    }),
    text: `Hi ${firstNameOf(ctx.name)}, your Elvera trial is ending${days != null ? ` in ${days} days` : ''}. Upgrade to keep everything live: ${base}/settings?tab=billing`,
  };
}

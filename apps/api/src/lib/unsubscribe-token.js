import crypto from 'node:crypto';
import { config } from './config.js';

/**
 * Stateless, tamper-proof unsubscribe tokens for email/SMS links.
 * Format: `<base64url(workspaceId.customerId)>.<base64url(HMAC-SHA256)>`.
 * The HMAC is keyed on the cookie secret, so a recipient can't forge a link
 * for another customer, and no per-link row is needed.
 */
const secret = () => config.cookieSecret;

function sign(body) {
  return crypto.createHmac('sha256', secret()).update(body).digest('base64url');
}

export function createUnsubscribeToken(workspaceId, customerId) {
  const body = Buffer.from(`${workspaceId}.${customerId}`).toString('base64url');
  return `${body}.${sign(body)}`;
}

/** @returns {{ workspaceId: string, customerId: string } | null} */
export function verifyUnsubscribeToken(token) {
  if (!token || typeof token !== 'string') return null;
  const dot = token.lastIndexOf('.');
  if (dot <= 0) return null;
  const body = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = sign(body);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  const [workspaceId, customerId] = Buffer.from(body, 'base64url').toString('utf8').split('.');
  if (!workspaceId || !customerId) return null;
  return { workspaceId, customerId };
}

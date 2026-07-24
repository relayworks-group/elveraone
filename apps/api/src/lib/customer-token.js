import jwt from 'jsonwebtoken';
import { config } from './config.js';

// Storefront customer sessions are a single signed, HTTP-only cookie — no
// Redis refresh rotation (that's the staff model in lib/session.js). A
// shopper session is lower-risk and long-lived; the token carries the
// workspace it belongs to so a cookie can never be replayed against a
// different store on a shared dev origin.

const COOKIE_NAME = 'customer_token';
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const isProduction = config.env === 'production';

const cookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: 'lax',
  path: '/',
  maxAge: MAX_AGE_MS,
};

/** Sign a customer session token bound to one workspace. */
export function signCustomerToken({ customerId, workspaceId }) {
  return jwt.sign({ sub: customerId, wid: workspaceId, typ: 'customer' }, config.jwt.accessSecret, {
    expiresIn: '30d',
  });
}

/**
 * Verify a customer token and confirm it belongs to `workspaceId` (the
 * tenant resolved from the request). Returns the customer id, or null when
 * the token is missing, invalid, expired, the wrong type, or scoped to a
 * different store.
 */
export function readCustomerToken(req, workspaceId) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) return null;
  try {
    const payload = jwt.verify(token, config.jwt.accessSecret);
    if (payload.typ !== 'customer') return null;
    if (payload.wid !== workspaceId) return null;
    return payload.sub;
  } catch {
    return null;
  }
}

export function setCustomerCookie(res, token) {
  res.cookie(COOKIE_NAME, token, cookieOptions);
}

export function clearCustomerCookie(res) {
  res.clearCookie(COOKIE_NAME, { path: '/' });
}

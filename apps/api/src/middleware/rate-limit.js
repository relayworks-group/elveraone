import rateLimit from 'express-rate-limit';

// Redis store will be added once redis integration is wired up.
// For now, use in-memory store (fine for local dev).

const env = process.env.NODE_ENV || 'development';
const isDev = env === 'development' || env === 'test';

/**
 * Global rate limit (per IP). The dev/test caps are loose enough that
 * normal UI testing — including multiple browser windows, TanStack Query
 * refetches on focus, and the polling /auth/me liveness check — never
 * trips them. Production keeps a sensible 200/min that's well above what
 * a single human user can generate but tight enough to deter scraping.
 */
export const globalRateLimiter = rateLimit({
  windowMs: 60_000,
  max: isDev ? 2000 : 200,
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * Strict limiter for brute-force-sensitive endpoints (login, register,
 * forgot-password, MFA login, etc). Applied per-route in `auth.routes.js`,
 * not at the router level — so reading /auth/me or /auth/sessions falls
 * under the global limit instead of this one.
 */
export const authRateLimiter = rateLimit({
  windowMs: 60_000,
  max: isDev ? 100 : 10,
  standardHeaders: true,
  legacyHeaders: false,
});

/** Strict limiter for AI endpoints. */
export const aiRateLimiter = rateLimit({
  windowMs: 60_000,
  max: isDev ? 200 : 20,
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * Limiter for the public discount-code validate endpoint. Tighter than the
 * global cap because an unauthenticated caller could otherwise probe for
 * valid codes at scale. Cap is per-IP per-minute; a legitimate customer
 * typing a code at checkout will never come close.
 */
export const publicValidateRateLimiter = rateLimit({
  windowMs: 60_000,
  max: isDev ? 200 : 20,
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * Limiter for the public checkout-session creation endpoint. Creates
 * Stripe sessions + Order rows; rate-limit prevents both inventory
 * exhaustion attacks and Stripe API spend abuse. A legitimate buyer
 * triggers one of these per checkout button click.
 */
export const publicCheckoutRateLimiter = rateLimit({
  windowMs: 60_000,
  max: isDev ? 60 : 10,
  standardHeaders: true,
  legacyHeaders: false,
});

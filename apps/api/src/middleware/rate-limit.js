import rateLimit from 'express-rate-limit';

// Redis store will be added once redis integration is wired up.
// For now, use in-memory store (fine for local dev).

/** Global rate limiter — generous default. */
export const globalRateLimiter = rateLimit({
  windowMs: 60_000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
});

/** Strict limiter for auth endpoints. */
export const authRateLimiter = rateLimit({
  windowMs: 60_000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
});

/** Strict limiter for AI endpoints. */
export const aiRateLimiter = rateLimit({
  windowMs: 60_000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
});

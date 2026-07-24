import jwt from 'jsonwebtoken';
import { config } from '../lib/config.js';
import { UnauthorizedError } from '../lib/errors.js';

/**
 * Extracts and verifies JWT from cookie or Authorization header.
 * Sets req.userId and req.sessionId on success.
 */
export const authenticate = (req, _res, next) => {
  const token = req.signedCookies?.accessToken || req.headers.authorization?.replace('Bearer ', '');

  if (!token) throw new UnauthorizedError();

  try {
    const payload = jwt.verify(token, config.jwt.accessSecret);
    req.userId = payload.sub;
    req.sessionId = payload.sessionId || null;
    next();
  } catch {
    throw new UnauthorizedError('Invalid or expired token');
  }
};
